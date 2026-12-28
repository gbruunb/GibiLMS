import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** One decision on a page (accept an invitation, join a class): a centered card. */
export function FocusCard({
    icon: Icon,
    tone = 'primary',
    title,
    description,
    children,
}: {
    icon: LucideIcon;
    tone?: 'primary' | 'danger';
    title: string;
    description?: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className="mx-auto w-full max-w-lg px-4 py-10 sm:py-16">
            <div className="space-y-6 rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
                <span
                    className={cn(
                        'flex size-12 items-center justify-center rounded-xl',
                        tone === 'primary'
                            ? 'bg-primary-soft text-primary-soft-foreground'
                            : 'bg-destructive-soft text-destructive-foreground',
                    )}
                >
                    <Icon aria-hidden="true" className="size-6" />
                </span>
                <div className="space-y-1.5">
                    <h1 className="text-2xl font-semibold">{title}</h1>
                    {description && (
                        <div className="text-muted-foreground">
                            {description}
                        </div>
                    )}
                </div>
                {children}
            </div>
        </div>
    );
}
