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

// Class names are written out in full so Tailwind can find them.
const tones: Record<
    ToastTone,
    { icon: LucideIcon; text: string; bar: string }
> = {
    success: {
        icon: CircleCheck,
        text: 'text-status-graded',
        bar: 'bg-status-graded',
    },
    info: {
        icon: Info,
        text: 'text-status-submitted',
        bar: 'bg-status-submitted',
    },
    warning: {
        icon: TriangleAlert,
        text: 'text-status-returned',
        bar: 'bg-status-returned',
    },
    error: {
        icon: CircleAlert,
        text: 'text-status-missing',
        bar: 'bg-status-missing',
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
    const { icon: Icon, text, bar } = tones[tone];
    const timed = Number.isFinite(duration);

    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            className="relative flex w-full items-start gap-3 overflow-hidden rounded-lg border bg-popover py-3 pr-10 pl-4 text-popover-foreground shadow-lg sm:w-[356px]"
        >
            <Icon
                aria-hidden="true"
                className={cn('mt-0.5 size-5 shrink-0', text)}
            />

            <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{title}</p>
                {description && (
                    <p className="mt-0.5 text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
                {action && (
                    <button
                        type="button"
                        onClick={() => {
                            action.onClick();
                            toast.dismiss(id);
                        }}
                        className="mt-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                        {action.label}
                    </button>
                )}
            </div>

            <button
                type="button"
                onClick={() => toast.dismiss(id)}
                aria-label={tOutside('Close notification')}
                className="absolute top-2 right-2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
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
                    className={cn(
                        'toast-countdown absolute inset-x-0 bottom-0 h-0.5 opacity-70 motion-reduce:hidden',
                        bar,
                    )}
                />
            )}
        </div>
    );
}
