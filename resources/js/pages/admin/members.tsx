import { Head, router, useForm } from '@inertiajs/react';
import { Send } from 'lucide-react';
import InputError from '@/components/input-error';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
};

/** University admin: users and admin appointments. */
export default function AdminMembers({ search, members }: Props) {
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
                <div className="grid gap-8 md:grid-cols-[1fr_20rem]">
                    <section className="space-y-3">
                        <Input
                            type="search"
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
                        <div className="overflow-x-auto rounded-lg border bg-card">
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
                                                            : 'outline'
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
                    <form
                        className="space-y-3"
                        onSubmit={(e) => {
                            e.preventDefault();
                            invite.post(path('admin/admins'), {
                                onSuccess: () => invite.reset(),
                            });
                        }}
                    >
                        <h2 className="text-lg font-semibold">
                            {t('Appoint an admin')}
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'They receive an email invitation and become admin when they accept.',
                            )}
                        </p>
                        <div className="grid gap-2">
                            <Label htmlFor="admin-email">{t('Email')}</Label>
                            <Input
                                id="admin-email"
                                type="email"
                                value={invite.data.email}
                                onChange={(e) =>
                                    invite.setData('email', e.target.value)
                                }
                                required
                            />
                            <InputError message={invite.errors.email} />
                        </div>
                        <Button type="submit" disabled={invite.processing}>
                            <Send aria-hidden="true" />
                            {t('Send invitation')}
                        </Button>
                    </form>
                </div>
            </PageBody>
        </>
    );
}
