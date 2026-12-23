import { CalendarClock } from 'lucide-react';
import { formatDateTime, formatOverdue, formatRelative } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/** Real date next to the relative one, e.g. "25 ธ.ค. 2569 23:59 · อีก 2 วัน". */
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
                'inline-flex flex-wrap items-center gap-x-1.5 text-sm',
                className,
            )}
        >
            <CalendarClock
                aria-hidden="true"
                className="size-4 text-muted-foreground"
            />
            <span>{t('Due')}</span>
            <time dateTime={at} className="tabular font-medium">
                {formatDateTime(at)}
            </time>
            <span
                className={cn(
                    'text-muted-foreground',
                    overdue && 'text-status-missing',
                )}
            >
                ({overdue ? formatOverdue(at, now) : formatRelative(at, now)})
            </span>
        </span>
    );
}
