import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Says what is empty and what to do next, instead of a blank area. */
export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    compact = false,
    className,
}: {
    icon: LucideIcon;
    title: string;
    description?: string;
    action?: ReactNode;
    compact?: boolean;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-col items-center gap-3 text-center',
                compact ? 'py-8' : 'py-14',
                className,
            )}
        >
            <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                <Icon aria-hidden="true" className="size-6" />
            </span>
            <div className="space-y-1">
                <p className="font-semibold">{title}</p>
                {description && (
                    <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {action && <div className="mt-1">{action}</div>}
        </div>
    );
}
