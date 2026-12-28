import { useSyncExternalStore } from 'react';

/*
 * An on-screen confirm instead of the browser's window.confirm (UAT feedback).
 * `await ask(...)` opens the dialog (components/feedback/ask-dialog.tsx,
 * mounted once in the layout) and resolves true only when the user confirms.
 */
export type AskOptions = {
    /** The question, already translated. */
    message: string;
    /** Label of the confirm button, already translated. */
    confirmLabel?: string;
    /** Red confirm button, for deleting or removing. */
    destructive?: boolean;
};

type State = (AskOptions & { open: true }) | { open: false };

let state: State = { open: false };
let resolve: ((ok: boolean) => void) | null = null;
const listeners = new Set<() => void>();

function emit(next: State): void {
    state = next;
    listeners.forEach((listener) => listener());
}

export function ask(options: AskOptions | string): Promise<boolean> {
    // A second question replaces an unanswered one, which counts as "no".
    resolve?.(false);

    emit({
        open: true,
        ...(typeof options === 'string' ? { message: options } : options),
    });

    return new Promise((done) => {
        resolve = done;
    });
}

export function answer(ok: boolean): void {
    resolve?.(ok);
    resolve = null;
    emit({ open: false });
}

export function useAsk(): State {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => state,
        () => state,
    );
}
