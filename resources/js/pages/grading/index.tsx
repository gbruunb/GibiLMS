import { Head, Link, router } from '@inertiajs/react';
import { Megaphone, Pencil } from 'lucide-react';
import { useState } from 'react';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader } from '@/components/page-header';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

export type PublicationData = {
    id: number;
    title: string;
    assignmentId: number;
    maxPoints: string | null;
    section: string;
    sectionId: number;
    course: string;
    courseId: number;
    dueAt: string | null;
};
type Row = {
    id: number;
    name: string;
    state: SubmissionState;
    late: boolean;
    missing: boolean;
    submittedAt: string | null;
    draft: string | null;
    released: string | null;
};
type Props = {
    publication: PublicationData;
    rows: Row[];
    releasePreview: {
        release: number[];
        skipped: { id: number; name: string; reason: string }[];
    };
    can: { release: boolean; manage: boolean };
};

/** Everyone in the section with status and grade, and release with a preview (GRD-4). */
export default function GradingIndex({
    publication,
    rows,
    releasePreview,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [confirm, setConfirm] = useState(false);
    const submitted = rows.filter(
        (r) => r.state !== 'not_submitted' && r.state !== 'excused',
    ).length;

    return (
        <>
            <Head title={t('Grading: :title', { title: publication.title })} />
            <PageBody>
                <PageHeader
                    title={publication.title}
                    description={`${publication.course} · ${publication.section}${publication.dueAt ? ` · ${t('Due')} ${formatDateTime(publication.dueAt)}` : ''}`}
                    back={{
                        href: path(`courses/${publication.courseId}`),
                        label: publication.course,
                    }}
                    actions={
                        <>
                            {can.manage && (
                                <Button variant="outline" asChild>
                                    <Link
                                        href={path(
                                            `assignments/${publication.assignmentId}/edit`,
                                        )}
                                    >
                                        <Pencil aria-hidden="true" />
                                        {t('Edit')}
                                    </Link>
                                </Button>
                            )}
                            {can.release && (
                                <Button
                                    onClick={() => setConfirm(true)}
                                    disabled={
                                        releasePreview.release.length === 0
                                    }
                                >
                                    <Megaphone aria-hidden="true" />
                                    {t('Release grades')}{' '}
                                    <span className="tabular">
                                        ({releasePreview.release.length})
                                    </span>
                                </Button>
                            )}
                        </>
                    }
                />

                <p className="tabular text-sm text-muted-foreground">
                    {t(':submitted of :total submitted', {
                        submitted,
                        total: rows.length,
                    })}
                </p>

                <div className="overflow-x-auto rounded-lg border bg-card">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('Student')}</TableHead>
                                <TableHead>{t('Status')}</TableHead>
                                <TableHead>{t('Submitted at')}</TableHead>
                                <TableHead className="text-right">
                                    {t('Draft')}
                                </TableHead>
                                <TableHead className="text-right">
                                    {t('Released')}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow key={r.id}>
                                    <TableCell>
                                        <Link
                                            href={path(
                                                `submissions/${r.id}/grade`,
                                            )}
                                            className="font-medium hover:underline"
                                        >
                                            {r.name}
                                        </Link>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <SubmissionStatus state={r.state} />
                                            {r.missing && (
                                                <SubmissionFlag flag="missing" />
                                            )}
                                            {r.late && (
                                                <SubmissionFlag flag="late" />
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell className="tabular text-sm">
                                        {r.submittedAt
                                            ? formatDateTime(r.submittedAt)
                                            : '-'}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {formatPoints(r.draft)}
                                    </TableCell>
                                    <TableCell className="tabular text-right">
                                        {formatPoints(r.released)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>

                <AlertDialog open={confirm} onOpenChange={setConfirm}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {t('Release :count grades?', {
                                    count: releasePreview.release.length,
                                })}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {t(
                                    'These students will see their score and get a notification. Scores are not included in the email.',
                                )}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        {releasePreview.skipped.length > 0 && (
                            <div className="max-h-48 overflow-y-auto rounded-md border p-3 text-sm">
                                <p className="font-medium">
                                    {t('Not released (:count)', {
                                        count: releasePreview.skipped.length,
                                    })}
                                </p>
                                <ul className="mt-1 space-y-0.5 text-muted-foreground">
                                    {releasePreview.skipped.map((s) => (
                                        <li key={s.id}>
                                            {s.name}: {s.reason}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        <AlertDialogFooter>
                            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    router.post(
                                        path(
                                            `publications/${publication.id}/release`,
                                        ),
                                        {
                                            submission_ids:
                                                releasePreview.release,
                                        },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {t('Release')}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </PageBody>
        </>
    );
}
