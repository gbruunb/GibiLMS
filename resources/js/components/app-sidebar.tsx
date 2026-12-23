import { usePage } from '@inertiajs/react';
import {
    BookOpen,
    Building,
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
} from '@/components/ui/sidebar';
import { useT } from '@/lib/i18n';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const t = useT();
    const { auth, currentInstitution, memberships } = usePage().props;
    const institution = currentInstitution ?? memberships[0] ?? null;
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
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <InstitutionSwitcher />
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={main} label={t('Learning')} />
                {admin.length > 0 && (
                    <NavMain items={admin} label={t('Administration')} />
                )}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
