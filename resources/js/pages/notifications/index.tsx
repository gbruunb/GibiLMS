import { Head, Link, router } from '@inertiajs/react';
import {
    Award,
    Bell,
    BellOff,
    CalendarClock,
    CheckCheck,
    FilePlus2,
    Megaphone,
    Settings,
    Undo2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { formatDateTime, formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type Item = {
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
};

/** Every notification names the work, the course and the time, and opens it (NTF-1, P3). */
export default function Notifications({
    notifications,
}: {
    notifications: Item[];
}) {
    const t = useT();
    const kinds: Record<string, string> = {
        assignment_new: t('New work'),
        assignment_due: t('Due soon'),
        assignment_returned: t('Returned for revision'),
        grades_released: t('Grade released'),
        announcement: t('Announcement'),
        submitted: t('Submitted'),
        excused: t('Excused'),
    };

    return (
        <>
            <Head title={t('Notifications')} />
            <PageBody>
                <PageHeader
                    title={t('Notifications')}
                    actions={
                        <>
                            <Button variant="outline" asChild>
                                <Link href="/settings/notifications">
                                    <Settings aria-hidden="true" />
                                    {t('Notification settings')}
                                </Link>
                            </Button>
                            {notifications.some((n) => !n.read) && (
                                <Button
                                    variant="outline"
                                    onClick={() =>
                                        router.post(
                                            '/notifications/read-all',
                                            {},
                                            { preserveScroll: true },
                                        )
                                    }
                                >
                                    <CheckCheck aria-hidden="true" />
                                    {t('Mark all as read')}
                                </Button>
                            )}
                        </>
                    }
                />
                {notifications.length === 0 ? (
                    <EmptyState
                        icon={BellOff}
                        title={t('No notifications yet')}
                    />
                ) : (
                    <ul className="divide-y rounded-lg border bg-card">
                        {notifications.map((n) => {
                            const Icon = (n.kind && ICONS[n.kind]) || Bell;

                            return (
                                <li key={n.id}>
                                    <a
                                        href={`/notifications/${n.id}`}
                                        className={cn(
                                            'flex gap-4 px-4 py-3.5 hover:bg-accent',
                                            !n.read && 'bg-accent/40',
                                        )}
                                    >
                                        <Icon
                                            aria-hidden="true"
                                            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm text-muted-foreground">
                                                {n.kind
                                                    ? (kinds[n.kind] ?? n.kind)
                                                    : ''}{' '}
                                                · {n.course}
                                            </p>
                                            <p
                                                className={cn(
                                                    'truncate',
                                                    !n.read && 'font-semibold',
                                                )}
                                            >
                                                {n.title}
                                            </p>
                                            {n.dueAt && (
                                                <p className="tabular text-sm text-muted-foreground">
                                                    {t('Due')}{' '}
                                                    {formatDateTime(n.dueAt)}
                                                </p>
                                            )}
                                        </div>
                                        <time
                                            dateTime={n.at}
                                            className="shrink-0 text-sm text-muted-foreground"
                                        >
                                            {formatRelative(n.at)}
                                        </time>
                                        {!n.read && (
                                            <span className="sr-only">
                                                {t('Unread')}
                                            </span>
                                        )}
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </PageBody>
        </>
    );
}
