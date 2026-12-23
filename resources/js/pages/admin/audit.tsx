import { Head } from '@inertiajs/react';
import { ScrollText } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { PageBody, PageHeader } from '@/components/page-header';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatDateTime } from '@/lib/datetime';
import { useT } from '@/lib/i18n';

type Props = {
    entries: {
        id: number;
        action: string;
        subject: string | null;
        actor: string | null;
        at: string;
    }[];
};

export default function AdminAudit({ entries }: Props) {
    const t = useT();

    return (
        <>
            <Head title={t('Audit log')} />
            <PageBody>
                <PageHeader
                    title={t('Audit log')}
                    description={t(
                        'Grade releases, role changes, Google links and support access. Entries cannot be edited.',
                    )}
                />
                {entries.length === 0 ? (
                    <EmptyState icon={ScrollText} title={t('No entries yet')} />
                ) : (
                    <div className="overflow-x-auto rounded-lg border bg-card">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t('When')}</TableHead>
                                    <TableHead>{t('Who')}</TableHead>
                                    <TableHead>{t('Action')}</TableHead>
                                    <TableHead>{t('Subject')}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {entries.map((e) => (
                                    <TableRow key={e.id}>
                                        <TableCell className="tabular text-sm">
                                            {formatDateTime(e.at)}
                                        </TableCell>
                                        <TableCell>
                                            {e.actor ?? t('System')}
                                        </TableCell>
                                        <TableCell>
                                            <code className="text-sm">
                                                {e.action}
                                            </code>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {e.subject ?? '-'}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                )}
            </PageBody>
        </>
    );
}
