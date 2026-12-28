import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

/**
 * Items with a `component` switch to that page at once and show its skeleton
 * while data loads (instant visit, to-do N4). They are only links the user is
 * allowed to open, so no other page can flash (to-do N5).
 */
export function NavMain({
    items,
    label,
    children,
}: {
    items: NavItem[];
    label: string;
    /** Extra menu items after the links, such as an action button. */
    children?: React.ReactNode;
}) {
    const { isCurrentUrl } = useCurrentUrl();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                            asChild
                            isActive={isCurrentUrl(item.href)}
                            tooltip={{ children: item.title }}
                        >
                            <Link
                                href={item.href}
                                prefetch
                                {...(item.component
                                    ? {
                                          instant: true,
                                          component: item.component,
                                      }
                                    : {})}
                            >
                                {item.icon && <item.icon />}
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
                {children}
            </SidebarMenu>
        </SidebarGroup>
    );
}
