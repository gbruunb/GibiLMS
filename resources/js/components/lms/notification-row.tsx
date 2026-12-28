import {
    Award,
    Bell,
    BookOpen,
    CalendarClock,
    FilePlus2,
    MailPlus,
    Megaphone,
    Undo2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { DueDate } from '@/components/lms/due-date';
import { Badge } from '@/components/ui/badge';
import { formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type NotificationItem = {
    id: string;
    kind: string | null;
    title: string;
    course: string;
    institution: string;
    url: string | null;
    dueAt: string | null;
    at: string;
    read: boolean;
};

const ICONS: Record<string, LucideIcon> = {
    assignment_new: FilePlus2,
    assignment_due: CalendarClock,
    assignment_returned: Undo2,
    grades_released: Award,
    announcement: Megaphone,
    invitation: MailPlus,
    material_new: BookOpen,
};

/**
 * One notification: what, where and when, and it opens the item (NTF-1, P3).
 * Used on the notifications page and, compact, in the bell's panel.
 */
export function NotificationRow({
    n,
    compact = false,
}: {
    n: NotificationItem;
    compact?: boolean;
}) {
    const t = useT();
    const Icon = (n.kind && ICONS[n.kind]) || Bell;
    const kinds: Record<string, string> = {
        assignment_new: t('New work'),
        assignment_due: t('Due soon'),
        assignment_returned: t('Returned for revision'),
        grades_released: t('Grade released'),
        announcement: t('Announcement'),
        submitted: t('Submitted'),
        excused: t('Excused'),
        invitation: t('Invitation'),
        material_new: t('New material'),
    };

    return (
        <a
            href={`/notifications/${n.id}`}
            className={cn(
                'group flex items-start gap-3 transition-colors hover:bg-accent/70 active:bg-accent',
                compact ? 'px-3 py-2.5' : 'px-4 py-3.5',
                !n.read && 'bg-primary-soft/40',
            )}
        >
            <span
                className={cn(
                    'flex shrink-0 items-center justify-center rounded-lg',
                    compact ? 'size-8' : 'size-10',
                    n.read
                        ? 'bg-secondary text-muted-foreground'
                        : 'bg-primary-soft text-primary-soft-foreground',
                )}
            >
                <Icon
                    aria-hidden="true"
                    className={compact ? 'size-4' : 'size-5'}
                />
            </span>
            {compact ? (
                // Same three lines in every row: kind, what, where.
                <div className="grid min-w-0 flex-1 justify-items-start gap-0.5">
                    {n.kind && (
                        <Badge
                            variant={n.read ? 'neutral' : 'default'}
                            size="sm"
                        >
                            {kinds[n.kind] ?? n.kind}
                        </Badge>
                    )}
                    <p
                        className={cn(
                            'line-clamp-2 text-sm',
                            !n.read ? 'font-semibold' : 'text-foreground/90',
                        )}
                    >
                        {n.title}
                    </p>
                    <p className="max-w-full truncate text-xs text-muted-foreground">
                        {n.course || n.institution}
                    </p>
                </div>
            ) : (
                <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                        {n.kind && (
                            <Badge
                                variant={n.read ? 'neutral' : 'default'}
                                size="sm"
                            >
                                {kinds[n.kind] ?? n.kind}
                            </Badge>
                        )}
                        <span className="truncate text-muted-foreground">
                            {n.course || n.institution}
                        </span>
                    </p>
                    <p
                        className={cn(
                            'truncate',
                            !n.read ? 'font-semibold' : 'text-foreground/90',
                        )}
                    >
                        {n.title}
                    </p>
                    {n.dueAt && <DueDate at={n.dueAt} />}
                </div>
            )}
            <div className="flex shrink-0 flex-col items-end gap-2">
                <time dateTime={n.at} className="text-xs text-muted-foreground">
                    {formatRelative(n.at)}
                </time>
                {!n.read && (
                    <span className="size-2.5 rounded-full bg-primary">
                        <span className="sr-only">{t('Unread')}</span>
                    </span>
                )}
            </div>
        </a>
    );
}
