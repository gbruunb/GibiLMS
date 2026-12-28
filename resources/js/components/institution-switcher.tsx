import { Link, usePage } from '@inertiajs/react';
import { Building2, Check, ChevronsUpDown } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useT } from '@/lib/i18n';

/**
 * Shows the institution in use on every page (TEN-3) and switches between
 * the user's institutions (TEN-2).
 */
export function InstitutionSwitcher() {
    const t = useT();
    const { currentInstitution, memberships } = usePage().props;
    const shown = currentInstitution ?? null;

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent"
                        >
                            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                <Building2
                                    aria-hidden="true"
                                    className="size-[18px]"
                                />
                            </div>
                            <div className="grid min-w-0 flex-1 text-left text-sm leading-normal">
                                <span className="truncate font-semibold">
                                    {shown?.name ??
                                        (memberships.length === 0
                                            ? 'GibiLMS'
                                            : t('All institutions'))}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                    {memberships.length > 1
                                        ? t(':count institutions', {
                                              count: memberships.length,
                                          })
                                        : memberships.length === 0
                                          ? t('Not in a class yet')
                                          : 'GibiLMS'}
                                </span>
                            </div>
                            {memberships.length > 1 && (
                                <ChevronsUpDown
                                    aria-hidden="true"
                                    className="ml-auto size-4"
                                />
                            )}
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    {memberships.length > 0 && (
                        <DropdownMenuContent align="start" className="w-64">
                            <DropdownMenuLabel>
                                {t('Switch institution')}
                            </DropdownMenuLabel>
                            {memberships.map((m) => (
                                <DropdownMenuItem key={m.id} asChild>
                                    <Link href={`/u/${m.slug}/courses`}>
                                        <span className="min-w-0 flex-1 truncate">
                                            {m.name}
                                        </span>
                                        {shown?.id === m.id && (
                                            <Check
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        )}
                                    </Link>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    )}
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
