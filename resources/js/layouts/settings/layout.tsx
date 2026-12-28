import { Bell, Link2, Palette, ShieldCheck, UserRound } from 'lucide-react';
import { Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useT } from '@/lib/i18n';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

export default function SettingsLayout({ children }: PropsWithChildren) {
    const t = useT();
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const sidebarNavItems: NavItem[] = [
        { title: t('Profile'), href: edit(), icon: UserRound },
        { title: t('Security'), href: editSecurity(), icon: ShieldCheck },
        {
            title: t('Notifications'),
            href: '/settings/notifications',
            icon: Bell,
        },
        { title: t('Google account'), href: '/settings/google', icon: Link2 },
        { title: t('Appearance'), href: editAppearance(), icon: Palette },
    ];

    return (
        <PageBody>
            <PageHeader
                title={t('Settings')}
                description={t('Manage your profile and account settings')}
            />

            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
                <aside>
                    <nav
                        className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
                        aria-label={t('Settings')}
                    >
                        {sidebarNavItems.map((item, index) => {
                            const active = isCurrentOrParentUrl(item.href);

                            return (
                                <Button
                                    key={`${toUrl(item.href)}-${index}`}
                                    variant="ghost"
                                    asChild
                                    className={cn(
                                        'shrink-0 justify-start lg:w-full',
                                        active &&
                                            'bg-primary-soft text-primary-soft-foreground hover:bg-primary-soft',
                                    )}
                                >
                                    <Link
                                        href={item.href}
                                        aria-current={
                                            active ? 'page' : undefined
                                        }
                                    >
                                        {item.icon && (
                                            <item.icon aria-hidden="true" />
                                        )}
                                        {item.title}
                                    </Link>
                                </Button>
                            );
                        })}
                    </nav>
                </aside>

                {/* Each settings page is a stack of cards (one topic per card). */}
                <div className="max-w-2xl space-y-6 [&>section]:rounded-xl [&>section]:border [&>section]:bg-card [&>section]:p-5 [&>section]:shadow-xs sm:[&>section]:p-6">
                    {children}
                </div>
            </div>
        </PageBody>
    );
}
