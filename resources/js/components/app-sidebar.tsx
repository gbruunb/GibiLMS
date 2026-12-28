import { usePage } from '@inertiajs/react';
import {
    BookOpen,
    Building,
    KeyRound,
    ListChecks,
    ScrollText,
    Search,
    Users,
} from 'lucide-react';
import { InstitutionSwitcher } from '@/components/institution-switcher';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarSeparator,
} from '@/components/ui/sidebar';
import { joinDialog } from '@/lib/join-dialog';
import { useT } from '@/lib/i18n';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const t = useT();
    const { auth, currentInstitution, memberships, lastInstitutionId } =
        usePage().props;
    // Outside an institution (My work), the one used last, so "Courses" does
    // not jump to whichever comes first alphabetically.
    const institution =
        currentInstitution ??
        memberships.find((m) => m.id === lastInstitutionId) ??
        memberships[0] ??
        null;
    const isAdmin =
        institution !== null &&
        memberships.some((m) => m.id === institution.id && m.role === 'admin');

    const main: NavItem[] = [
        {
            title: t('My work'),
            href: '/my-work',
            icon: ListChecks,
            component: 'my-work',
        },
        { title: t('Search'), href: '/search', icon: Search },
        ...(institution
            ? [
                  {
                      title: t('Courses'),
                      href: `/u/${institution.slug}/courses`,
                      icon: BookOpen,
                      component: 'courses/index',
                  },
              ]
            : []),
    ];

    const admin: NavItem[] = [
        ...(isAdmin && institution
            ? [
                  {
                      title: t('Members'),
                      href: `/u/${institution.slug}/admin/members`,
                      icon: Users,
                  },
                  {
                      title: t('Audit log'),
                      href: `/u/${institution.slug}/admin/audit`,
                      icon: ScrollText,
                  },
              ]
            : []),
        ...(auth.user?.is_platform_admin
            ? [
                  {
                      title: t('All institutions'),
                      href: '/platform/institutions',
                      icon: Building,
                  },
              ]
            : []),
    ];

    return (
        <Sidebar collapsible="icon" variant="sidebar">
            {/* Same height as the top bar (h-16), so their bottom borders line up. */}
            <SidebarHeader className="h-16 shrink-0 justify-center border-b border-sidebar-border px-3 py-0 group-data-[collapsible=icon]:px-0">
                <InstitutionSwitcher />
            </SidebarHeader>

            <SidebarContent className="gap-2 py-3">
                <NavMain items={main} label={t('Learning')}>
                    {/* Join is a dialog, reachable from every page (AUTH-03). */}
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            tooltip={{ children: t('Join a class') }}
                            onClick={() => joinDialog.open()}
                        >
                            <KeyRound />
                            <span>{t('Join a class')}</span>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </NavMain>
                {admin.length > 0 && (
                    <NavMain items={admin} label={t('Administration')} />
                )}
            </SidebarContent>

            <SidebarSeparator className="mx-0" />
            <SidebarFooter className="p-3 group-data-[collapsible=icon]:px-0">
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
