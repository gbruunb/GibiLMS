import { Head } from '@inertiajs/react';
import { ScrollText } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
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
        detail: string | null;
        actor: string | null;
        at: string;
    }[];
};

const ACTIONS: Record<
    string,
    {
        label: string;
        variant:
            | 'default'
            | 'success'
            | 'warning'
            | 'danger'
            | 'info'
            | 'neutral'
            | 'private';
    }
> = {
    grades_released: { label: 'Grades released', variant: 'success' },
    ta_permissions_changed: {
        label: 'TA permissions changed',
        variant: 'private',
    },
    member_removed: { label: 'Member removed', variant: 'danger' },
    role_granted: { label: 'Role granted', variant: 'info' },
    admin_invited: { label: 'Admin invited', variant: 'warning' },
    invitation_revoked: { label: 'Invitation cancelled', variant: 'neutral' },
    google_linked: { label: 'Google connected', variant: 'default' },
    google_unlinked: { label: 'Google disconnected', variant: 'neutral' },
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
                    <div className="rounded-xl border border-dashed bg-card">
                        <EmptyState
                            icon={ScrollText}
                            title={t('No entries yet')}
                        />
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t('When')}</TableHead>
                                    <TableHead>{t('Who')}</TableHead>
                                    <TableHead>{t('Action')}</TableHead>
                                    <TableHead>{t('Details')}</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {entries.map((e) => (
                                    <TableRow key={e.id}>
                                        <TableCell className="tabular text-sm">
                                            {formatDateTime(e.at)}
                                        </TableCell>
                                        <TableCell className="font-semibold">
                                            {e.actor ?? t('System')}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    ACTIONS[e.action]
                                                        ?.variant ?? 'neutral'
                                                }
                                            >
                                                {ACTIONS[e.action]
                                                    ? t(ACTIONS[e.action].label)
                                                    : e.action}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-sm whitespace-normal text-muted-foreground">
                                            {e.detail ?? '-'}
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
