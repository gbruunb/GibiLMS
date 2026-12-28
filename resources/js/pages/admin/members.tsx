import { Head, router, useForm } from '@inertiajs/react';
import { Search, Send, ShieldPlus } from 'lucide-react';
import { PageBody, PageHeader } from '@/components/page-header';
import { RevokeInvitation } from '@/components/revoke-invitation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui-kit/field';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

type Props = {
    search: string;
    members: {
        id: number;
        name: string;
        email: string;
        role: 'admin' | 'member';
        studentCode: string | null;
        status: string;
    }[];
    invitations: { id: number; email: string }[];
};

/** University admin: users and admin appointments. */
export default function AdminMembers({ search, members, invitations }: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const invite = useForm({ email: '' });

    return (
        <>
            <Head title={t('Members')} />
            <PageBody>
                <PageHeader
                    title={t('Members')}
                    description={t(
                        'Everyone in this institution. Admins manage settings, courses and members.',
                    )}
                />
                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <section className="space-y-3">
                        <div className="relative">
                            <Search
                                aria-hidden="true"
                                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                            />
                            <Input
                                type="search"
                                className="pl-9"
                                aria-label={t('Search members')}
                                placeholder={t('Search by name or email')}
                                defaultValue={search}
                                onChange={(e) =>
                                    router.get(
                                        path('admin/members'),
                                        { q: e.target.value },
                                        { preserveState: true, replace: true },
                                    )
                                }
                            />
                        </div>
                        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('Name')}</TableHead>
                                        <TableHead>
                                            {t('Student code')}
                                        </TableHead>
                                        <TableHead>{t('Role')}</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {members.map((m) => (
                                        <TableRow key={m.id}>
                                            <TableCell>
                                                <p className="font-medium">
                                                    {m.name}
                                                </p>
                                                <p className="text-sm text-muted-foreground">
                                                    {m.email}
                                                </p>
                                            </TableCell>
                                            <TableCell className="tabular">
                                                {m.studentCode ?? '-'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        m.role === 'admin'
                                                            ? 'default'
                                                            : 'neutral'
                                                    }
                                                >
                                                    {m.role === 'admin'
                                                        ? t('Admin')
                                                        : t('Member')}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </section>
                    <div className="space-y-6 self-start lg:sticky lg:top-20">
                        <form
                            className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
                            onSubmit={(e) => {
                                e.preventDefault();
                                invite.post(path('admin/admins'), {
                                    onSuccess: () => invite.reset(),
                                });
                            }}
                        >
                            <h2 className="flex items-center gap-2 font-semibold">
                                <ShieldPlus
                                    aria-hidden="true"
                                    className="size-4 text-muted-foreground"
                                />
                                {t('Appoint an admin')}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {t(
                                    'They receive an email invitation and become admin when they accept.',
                                )}
                            </p>
                            <Field
                                label={t('Email')}
                                htmlFor="admin-email"
                                error={invite.errors.email}
                            >
                                <Input
                                    id="admin-email"
                                    type="email"
                                    value={invite.data.email}
                                    onChange={(e) =>
                                        invite.setData('email', e.target.value)
                                    }
                                    required
                                />
                            </Field>
                            <Button type="submit" disabled={invite.processing}>
                                <Send aria-hidden="true" />
                                {t('Send invitation')}
                            </Button>
                        </form>
                        {invitations.length > 0 && (
                            <section className="space-y-2">
                                <h2 className="font-medium">
                                    {t('Waiting for acceptance')}
                                </h2>
                                <ul className="divide-y overflow-hidden rounded-xl border bg-card text-sm shadow-xs">
                                    {invitations.map((i) => (
                                        <li
                                            key={i.id}
                                            className="flex items-center gap-3 px-4 py-2.5"
                                        >
                                            <span className="min-w-0 flex-1 wrap-anywhere">
                                                {i.email}
                                            </span>
                                            <RevokeInvitation
                                                url={path(
                                                    `admin/invitations/${i.id}`,
                                                )}
                                                email={i.email}
                                            />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>
                </div>
            </PageBody>
        </>
    );
}
