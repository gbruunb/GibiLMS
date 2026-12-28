import { Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const TONES = {
    primary: 'bg-primary-soft text-primary-soft-foreground',
    success: 'bg-status-graded-soft text-status-graded',
    warning: 'bg-status-returned-soft text-status-returned',
    danger: 'bg-status-missing-soft text-status-missing',
    neutral: 'bg-secondary text-secondary-foreground',
} as const;

/** A number people scan for first: what needs attention, how many. */
export function StatCard({
    label,
    value,
    icon: Icon,
    tone = 'neutral',
    hint,
    href,
}: {
    label: string;
    value: number | string;
    icon: LucideIcon;
    tone?: keyof typeof TONES;
    hint?: string;
    href?: string;
}) {
    const body = (
        <>
            <span
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-lg',
                    TONES[tone],
                )}
            >
                <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="tabular text-2xl font-semibold">{value}</p>
                {hint && (
                    <p className="truncate text-xs text-muted-foreground">
                        {hint}
                    </p>
                )}
            </div>
        </>
    );
    const base =
        'flex items-center gap-3 rounded-xl border bg-card p-4 shadow-xs';

    return href ? (
        <Link
            href={href}
            className={cn(
                base,
                'transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:translate-y-0 motion-reduce:transition-none',
            )}
        >
            {body}
        </Link>
    ) : (
        <div className={base}>{body}</div>
    );
}
