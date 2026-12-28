import { CalendarClock } from 'lucide-react';
import { formatDateTime, formatOverdue, formatRelative } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/** Real date next to the relative one, e.g. "25 ธ.ค. 2569 23:59" then an "อีก 2 วัน" chip. */
export function DueDate({
    at,
    now,
    className,
}: {
    at: string;
    now?: Date;
    className?: string;
}) {
    const t = useT();
    const overdue = new Date(at).getTime() < (now ?? new Date()).getTime();

    return (
        <span
            className={cn(
                'inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-muted-foreground',
                className,
            )}
        >
            <CalendarClock aria-hidden="true" className="size-3.5" />
            <span className="sr-only">{t('Due')}</span>
            <time dateTime={at} className="tabular text-foreground">
                {formatDateTime(at)}
            </time>
            <span
                className={cn(
                    'rounded px-1.5 text-xs font-semibold',
                    overdue
                        ? 'bg-status-missing-soft text-status-missing'
                        : 'bg-secondary text-secondary-foreground',
                )}
            >
                {overdue ? formatOverdue(at, now) : formatRelative(at, now)}
            </span>
        </span>
    );
}
