import { useSyncExternalStore } from 'react';

/*
 * One join dialog for the whole app (AUTH-03 feedback: a popup, not a page).
 * Anything can open it; the layout renders it once.
 */
type State = { open: boolean; code: string };

let state: State = { open: false, code: '' };
const listeners = new Set<() => void>();

function emit(next: State): void {
    state = next;
    listeners.forEach((listener) => listener());
}

export const joinDialog = {
    open: (code = '') => emit({ open: true, code: code.toUpperCase() }),
    close: () => emit({ ...state, open: false }),
};

export function useJoinDialog(): State {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => state,
        () => state,
    );
}
