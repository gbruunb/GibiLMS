import { Link, usePage } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

export function NotificationBell() {
    const t = useT();
    const { unreadNotifications } = usePage().props;
    const count = Number(unreadNotifications ?? 0);

    return (
        <Button variant="ghost" size="icon" asChild className="relative">
            <Link
                href="/notifications"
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
            </Link>
        </Button>
    );
}
