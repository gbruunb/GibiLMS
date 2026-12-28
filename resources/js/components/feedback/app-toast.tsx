import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { tOutside } from '@/lib/i18n';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export type AppToastProps = {
    id: string | number;
    tone: ToastTone;
    title: string;
    description?: string;
    duration: number;
    action?: { label: string; onClick: () => void };
};

// Solid colour per status so a toast stands out on any page (UAT-UX-02).
// The colours are fixed in both themes (--toast-* in app.css); class names
// are written out in full so Tailwind can find them.
const tones: Record<ToastTone, { icon: LucideIcon; box: string }> = {
    success: {
        icon: CircleCheck,
        box: 'bg-[var(--toast-success)] text-white',
    },
    info: {
        icon: Info,
        box: 'bg-[var(--toast-info)] text-white',
    },
    warning: {
        icon: TriangleAlert,
        box: 'bg-[var(--toast-warning)] text-[var(--toast-warning-text)]',
    },
    error: {
        icon: CircleAlert,
        box: 'bg-[var(--toast-error)] text-white',
    },
};

function subscribeToVisibility(callback: () => void): () => void {
    document.addEventListener('visibilitychange', callback);

    return () => document.removeEventListener('visibilitychange', callback);
}

/**
 * Sonner pauses its timer while the tab is hidden; the bar must pause too or
 * it would run out before the toast closes.
 */
function useDocumentHidden(): boolean {
    return useSyncExternalStore(
        subscribeToVisibility,
        () => document.hidden,
        () => false,
    );
}

export function AppToast({
    id,
    tone,
    title,
    description,
    duration,
    action,
}: AppToastProps) {
    const hidden = useDocumentHidden();
    const { icon: Icon, box } = tones[tone];
    const timed = Number.isFinite(duration);

    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className={cn(
                'relative flex w-full items-start gap-3 overflow-hidden rounded-xl py-3.5 pr-11 pl-3.5 shadow-lg sm:w-[380px]',
                box,
            )}
        >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-current/15">
                <Icon aria-hidden="true" className="size-5" />
            </span>

            <div className="min-w-0 flex-1 self-center">
                <p className="text-sm font-semibold">{title}</p>
                {description && (
                    <p className="mt-0.5 text-sm opacity-90">{description}</p>
                )}
                {action && (
                    <button
                        type="button"
                        onClick={() => {
                            action.onClick();
                            toast.dismiss(id);
                        }}
                        className="mt-2 rounded-md bg-current/15 px-2.5 py-1 text-sm font-semibold transition-colors hover:bg-current/25"
                    >
                        <span>{action.label}</span>
                    </button>
                )}
            </div>

            <button
                type="button"
                onClick={() => toast.dismiss(id)}
                aria-label={tOutside('Close notification')}
                className="absolute top-2.5 right-2.5 rounded-md p-1 opacity-80 transition-[opacity,background-color] hover:bg-current/15 hover:opacity-100"
            >
                <X aria-hidden="true" className="size-4" />
            </button>

            {timed && (
                <div
                    aria-hidden="true"
                    data-paused={hidden}
                    style={
                        {
                            '--toast-duration': `${duration}ms`,
                        } as React.CSSProperties
                    }
                    className="toast-countdown absolute inset-x-0 bottom-0 h-1 bg-current opacity-40 motion-reduce:hidden"
                />
            )}
        </div>
    );
}
