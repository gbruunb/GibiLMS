import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Says what is empty and what to do next, instead of a blank area. */
export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
}: {
    icon: LucideIcon;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-start gap-3 py-10 sm:items-center sm:text-center">
            <Icon
                aria-hidden="true"
                className="size-8 text-muted-foreground"
                strokeWidth={1.5}
            />
            <div>
                <p className="font-medium">{title}</p>
                {description && (
                    <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {action}
        </div>
    );
}
