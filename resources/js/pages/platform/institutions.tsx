import { Deferred, Head, useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { R2UsageCard } from '@/components/lms/r2-usage-card';
import type { R2Usage } from '@/components/lms/r2-usage-card';
import { PageBody, PageHeader } from '@/components/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Field } from '@/components/ui-kit/field';
import { formatFileSize } from '@/lib/datetime';
import { useT } from '@/lib/i18n';

type Props = {
    institutions: {
        id: number;
        name: string;
        slug: string;
        status: string;
        users: number;
        storageBytes: number;
    }[];
    r2?: R2Usage;
};

/** Platform admin: universities with users, storage and status. No coursework. */
export default function PlatformInstitutions({ institutions, r2 }: Props) {
    const t = useT();
    const form = useForm({ name: '', slug: '', admin_email: '' });

    return (
        <>
            <Head title={t('All institutions')} />
            <PageBody>
                <PageHeader
                    title={t('All institutions')}
                    description={t(
                        'Platform view: users, storage and status. Coursework and grades are not shown here.',
                    )}
                />

                <Deferred
                    data="r2"
                    fallback={<Skeleton className="h-64 w-full rounded-xl" />}
                >
                    {r2 ? <R2UsageCard usage={r2} /> : <></>}
                </Deferred>
                <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('Name')}</TableHead>
                                <TableHead className="text-right">
                                    {t('Users')}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t('Storage')}
                                </TableHead>
                                <TableHead>{t('Status')}</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {institutions.map((i) => (
                                <TableRow key={i.id}>
                                    <TableCell>
                                        <p className="font-semibold">
                                            {i.name}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            /u/{i.slug}
                                        </p>
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {i.users}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {formatFileSize(i.storageBytes)}
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            dot
                                            variant={
                                                i.status === 'active'
                                                    ? 'success'
                                                    : 'danger'
                                            }
                                        >
                                            {i.status === 'active'
                                                ? t('Active')
                                                : t('Suspended')}
                                        </Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
                <form
                    className="max-w-2xl space-y-4 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/platform/institutions', {
                            onSuccess: () => form.reset(),
                        });
                    }}
                >
                    <h2 className="text-lg font-semibold">
                        {t('Add an institution')}
                    </h2>
                    <div className="grid items-start gap-4 sm:grid-cols-2">
                        <Field
                            label={t('Name')}
                            htmlFor="i-name"
                            error={form.errors.name}
                        >
                            <Input
                                id="i-name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                aria-invalid={
                                    form.errors.name ? true : undefined
                                }
                                required
                            />
                        </Field>
                        <Field
                            label={t('Short name for URLs')}
                            htmlFor="i-slug"
                            error={form.errors.slug}
                        >
                            <Input
                                id="i-slug"
                                value={form.data.slug}
                                onChange={(e) =>
                                    form.setData(
                                        'slug',
                                        e.target.value.toLowerCase(),
                                    )
                                }
                                aria-invalid={
                                    form.errors.slug ? true : undefined
                                }
                                placeholder="kmutt"
                                required
                            />
                        </Field>
                    </div>
                    <Field
                        label={t('First admin email')}
                        htmlFor="i-admin"
                        error={form.errors.admin_email}
                    >
                        <Input
                            id="i-admin"
                            type="email"
                            value={form.data.admin_email}
                            onChange={(e) =>
                                form.setData('admin_email', e.target.value)
                            }
                            aria-invalid={
                                form.errors.admin_email ? true : undefined
                            }
                            required
                        />
                    </Field>
                    <Button type="submit" disabled={form.processing}>
                        <Plus aria-hidden="true" />
                        {t('Add institution')}
                    </Button>
                </form>
            </PageBody>
        </>
    );
}
