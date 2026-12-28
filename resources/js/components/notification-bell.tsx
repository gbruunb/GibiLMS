import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Bell, BellOff, CheckCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { NotificationRow } from '@/components/lms/notification-row';
import type { NotificationItem } from '@/components/lms/notification-row';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { useT } from '@/lib/i18n';

type Recent = { items: NotificationItem[]; unread: number };

/**
 * The bell opens a small panel with the newest notifications and a link to
 * all of them, so a quick look does not leave the page (UAT feedback).
 */
export function NotificationBell() {
    const t = useT();
    const { unreadNotifications } = usePage().props;
    const count = Number(unreadNotifications ?? 0);
    const [open, setOpen] = useState(false);
    const [recent, setRecent] = useState<Recent | null>(null);

    const load = useCallback(() => {
        fetch('/notifications/recent', {
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
        })
            .then((response) => (response.ok ? response.json() : null))
            .then((data: Recent | null) => data && setRecent(data))
            .catch(() => {});
    }, []);

    useEffect(() => {
        if (open) {
            load();
        }
    }, [open, load]);

    const unread = recent?.unread ?? count;

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="relative"
                    aria-label={
                        count > 0
                            ? t(':count unread notifications', { count })
                            : t('Notifications')
                    }
                >
                    <Bell aria-hidden="true" className="size-5" />
                    {count > 0 && (
                        <span className="tabular absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-primary px-1 text-center text-[11px] leading-4 font-semibold text-primary-foreground">
                            {count > 99 ? '99+' : count}
                        </span>
                    )}
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                sideOffset={8}
                collisionPadding={16}
                className="w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl p-0"
            >
                <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
                    <p className="font-semibold">{t('Notifications')}</p>
                    {unread > 0 && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                                router.post(
                                    '/notifications/read-all',
                                    {},
                                    { preserveScroll: true, onSuccess: load },
                                )
                            }
                        >
                            <CheckCheck aria-hidden="true" />
                            {t('Mark all as read')}
                        </Button>
                    )}
                </div>

                {recent === null ? (
                    <div className="grid gap-3 p-3" aria-busy="true">
                        {[0, 1, 2].map((i) => (
                            <div key={i} className="flex gap-3">
                                <Skeleton className="size-8 rounded-lg" />
                                <div className="grid flex-1 gap-2">
                                    <Skeleton className="h-3.5 w-1/3" />
                                    <Skeleton className="h-3.5 w-4/5" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : recent.items.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 px-3 py-8 text-sm text-muted-foreground">
                        <BellOff aria-hidden="true" className="size-6" />
                        {t('No notifications yet')}
                    </div>
                ) : (
                    <ul className="max-h-[min(26rem,60vh)] divide-y overflow-y-auto">
                        {recent.items.map((n) => (
                            <li key={n.id}>
                                <NotificationRow n={n} compact />
                            </li>
                        ))}
                    </ul>
                )}

                <Link
                    href="/notifications"
                    onClick={() => setOpen(false)}
                    className="flex items-center justify-center gap-1.5 border-t bg-surface px-3 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-accent"
                >
                    {t('See all notifications')}
                    <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
            </PopoverContent>
        </Popover>
    );
}
