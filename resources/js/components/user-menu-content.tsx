import { Link, router, usePage } from '@inertiajs/react';
import { Languages, LogOut, Settings } from 'lucide-react';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { UserInfo } from '@/components/user-info';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { useT } from '@/lib/i18n';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import type { User } from '@/types';

export function UserMenuContent({ user }: { user: User }) {
    const t = useT();
    const { locale } = usePage().props;
    const cleanup = useMobileNavigation();

    const handleLogout = () => {
        cleanup();
        // Nothing prefetched or remembered survives sign-out (to-do N5).
        router.flushAll();
    };

    const switchLanguage = () =>
        router.patch(
            '/settings/locale',
            { locale: locale === 'th' ? 'en' : 'th' },
            { preserveScroll: true },
        );

    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <UserInfo user={user} showEmail={true} />
                </div>
                {user.google_email && user.google_email !== user.email && (
                    // AUTH-2: show which Google account Drive will use.
                    <p className="px-1 pb-1.5 text-xs text-muted-foreground">
                        {t('Google: :email', { email: user.google_email })}
                    </p>
                )}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                    <Link
                        className="block w-full"
                        href={edit()}
                        prefetch
                        onClick={cleanup}
                    >
                        <Settings className="mr-2" />
                        {t('Settings')}
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={switchLanguage}>
                    <Languages className="mr-2" />
                    {locale === 'th' ? 'English' : 'ภาษาไทย'}
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <Link
                    className="block w-full"
                    href={logout()}
                    as="button"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2" />
                    {t('Log out')}
                </Link>
            </DropdownMenuItem>
        </>
    );
}
