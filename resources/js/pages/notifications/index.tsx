import { Head, Link, router } from '@inertiajs/react';
import { BellOff, CheckCheck, Settings } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { NotificationRow } from '@/components/lms/notification-row';
import type { NotificationItem } from '@/components/lms/notification-row';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

/** Every notification names the work, the course and the time, and opens it (NTF-1, P3). */
export default function Notifications({
    notifications,
}: {
    notifications: NotificationItem[];
}) {
    const t = useT();

    return (
        <>
            <Head title={t('Notifications')} />
            <PageBody>
                <PageHeader
                    title={t('Notifications')}
                    actions={
                        <>
                            <Button variant="ghost" asChild>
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
                    <div className="rounded-xl border border-dashed bg-card">
                        <EmptyState
                            icon={BellOff}
                            title={t('No notifications yet')}
                        />
                    </div>
                ) : (
                    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                        {notifications.map((n) => (
                            <li key={n.id}>
                                <NotificationRow n={n} />
                            </li>
                        ))}
                    </ul>
                )}
            </PageBody>
        </>
    );
}
