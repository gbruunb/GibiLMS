import { Head, useForm } from '@inertiajs/react';
import { Plus } from 'lucide-react';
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
};

/** Platform admin: universities with users, storage and status. No coursework. */
export default function PlatformInstitutions({ institutions }: Props) {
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
                <div className="overflow-x-auto rounded-lg border bg-card">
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
                                        <p className="font-medium">{i.name}</p>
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
                                            variant={
                                                i.status === 'active'
                                                    ? 'secondary'
                                                    : 'outline'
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
                    className="max-w-xl space-y-4"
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
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="i-name">{t('Name')}</Label>
                            <Input
                                id="i-name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="i-slug">
                                {t('Short name for URLs')}
                            </Label>
                            <Input
                                id="i-slug"
                                value={form.data.slug}
                                onChange={(e) =>
                                    form.setData(
                                        'slug',
                                        e.target.value.toLowerCase(),
                                    )
                                }
                                placeholder="kmutt"
                                required
                            />
                            <InputError message={form.errors.slug} />
                        </div>
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="i-admin">
                            {t('First admin email')}
                        </Label>
                        <Input
                            id="i-admin"
                            type="email"
                            value={form.data.admin_email}
                            onChange={(e) =>
                                form.setData('admin_email', e.target.value)
                            }
                            required
                        />
                        <InputError message={form.errors.admin_email} />
                    </div>
                    <Button type="submit" disabled={form.processing}>
                        <Plus aria-hidden="true" />
                        {t('Add institution')}
                    </Button>
                </form>
            </PageBody>
        </>
    );
}
