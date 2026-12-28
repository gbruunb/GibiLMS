import { toast } from 'sonner';
import { AppToast } from '@/components/feedback/app-toast';
import type { ToastTone } from '@/components/feedback/app-toast';

export type NotifyOptions = {
    description?: string;
    /** Milliseconds; Infinity keeps the toast until it is closed. */
    duration?: number;
    action?: { label: string; onClick: () => void };
    /** Reuse an id to update a toast in place; its countdown restarts. */
    id?: string | number;
};

const DEFAULT_DURATION: Record<ToastTone, number> = {
    success: 5000,
    info: 5000,
    warning: 7000,
    // Errors usually need reading and acting on, so they stay longer.
    error: 9000,
};

function show(tone: ToastTone, title: string, options: NotifyOptions = {}) {
    const duration = options.duration ?? DEFAULT_DURATION[tone];
    // A new key per call remounts the bar, so an updated toast starts a fresh countdown.
    const key = `${Date.now()}`;

    return toast.custom(
        (id) => (
            <AppToast
                key={key}
                id={id}
                tone={tone}
                title={title}
                description={options.description}
                duration={duration}
                action={options.action}
            />
        ),
        { id: options.id, duration },
    );
}

/**
 * The only way to show a toast. Never call sonner's toast() directly, so every
 * notification gets the same look, close button and countdown bar.
 */
export const notify = {
    success: (title: string, options?: NotifyOptions) =>
        show('success', title, options),
    info: (title: string, options?: NotifyOptions) =>
        show('info', title, options),
    warning: (title: string, options?: NotifyOptions) =>
        show('warning', title, options),
    error: (title: string, options?: NotifyOptions) =>
        show('error', title, options),
    dismiss: (id?: string | number) => toast.dismiss(id),
};

/**
 * A failed save of a long form: the fields stay red and the first reason
 * also comes as a toast, so it is seen without scrolling (UAT-CNT-06).
 */
export function notifyFirstError(
    errors: Record<string, string | undefined>,
): void {
    const first = Object.values(errors).find(Boolean);

    if (first) {
        notify.error(first);
    }
}
