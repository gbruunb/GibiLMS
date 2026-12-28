import { Head, Link, router, useRemember } from '@inertiajs/react';
import {
    AlarmClock,
    ClipboardCheck,
    Inbox,
    Megaphone,
    Pencil,
} from 'lucide-react';
import { useState } from 'react';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import { ClassComments } from '@/components/lms/class-comments';
import type { CommentData } from '@/components/lms/comment';
import type { SubmissionState } from '@/components/lms/submission-status';
import { DueDate } from '@/components/lms/due-date';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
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
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { SortableHead } from '@/components/ui-kit/sortable-head';
import { StatCard } from '@/components/ui-kit/stat-card';
import { TableSearch } from '@/components/ui-kit/table-search';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { matchesSearch, useTableSort } from '@/lib/table-sort';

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
    email: string;
    studentCode: string | null;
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
    publicComments?: CommentData[];
};

/** Everyone in the section with status and grade, and release with a preview (GRD-4). */
export default function GradingIndex({
    publication,
    rows,
    releasePreview,
    can,
    publicComments,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [confirm, setConfirm] = useState(false);
    const [filter, setFilter] = useState<'all' | 'grade' | 'missing'>('all');
    const submitted = rows.filter(
        (r) => r.state !== 'not_submitted' && r.state !== 'excused',
    ).length;
    const toGrade = rows.filter((r) => r.state === 'submitted');
    const missing = rows.filter((r) => r.missing);
    const released = rows.filter((r) => r.released !== null).length;
    const [query, setQuery] = useRemember('', `grading-${publication.id}-q`);
    const inFilter =
        filter === 'grade' ? toGrade : filter === 'missing' ? missing : rows;
    const {
        sorted: shown,
        sort,
        toggle,
    } = useTableSort(
        inFilter.filter((r) =>
            matchesSearch(query, r.name, r.email, r.studentCode),
        ),
        {
            name: (r) => r.name,
            status: (r) => statusRank(r),
            submittedAt: (r) => r.submittedAt,
            draft: (r) => (r.draft === null ? null : Number(r.draft)),
            released: (r) => (r.released === null ? null : Number(r.released)),
        },
        { key: 'name', dir: 'asc' },
        `grading-${publication.id}-sort`,
    );

    return (
        <>
            <Head title={t('Grading: :title', { title: publication.title })} />
            <PageBody>
                <PageHeader
                    title={publication.title}
                    eyebrow={
                        <>
                            <span className="truncate">
                                {publication.course}
                            </span>
                            <Badge variant="neutral" size="sm">
                                {publication.section}
                            </Badge>
                        </>
                    }
                    meta={
                        publication.dueAt ? (
                            <DueDate at={publication.dueAt} />
                        ) : (
                            <Badge variant="neutral">{t('No due date')}</Badge>
                        )
                    }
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
                            {/* Shown only when there is something to release. */}
                            {can.release &&
                                releasePreview.release.length === 0 && (
                                    <p className="self-center text-sm text-muted-foreground">
                                        {t('No draft grades to release yet.')}
                                    </p>
                                )}
                            {can.release &&
                                releasePreview.release.length > 0 && (
                                    <Button onClick={() => setConfirm(true)}>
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

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard
                        label={t('Submitted')}
                        value={`${submitted}/${rows.length}`}
                        icon={Inbox}
                        tone="neutral"
                    />
                    <StatCard
                        label={t('To grade')}
                        value={toGrade.length}
                        icon={ClipboardCheck}
                        tone={toGrade.length > 0 ? 'primary' : 'neutral'}
                    />
                    <StatCard
                        label={t('Released')}
                        value={released}
                        icon={Megaphone}
                        tone="success"
                    />
                    <StatCard
                        label={t('Missing')}
                        value={missing.length}
                        icon={AlarmClock}
                        tone={missing.length > 0 ? 'danger' : 'neutral'}
                    />
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <ToggleGroup
                        type="single"
                        variant="outline"
                        value={filter}
                        onValueChange={(v) =>
                            v && setFilter(v as typeof filter)
                        }
                        aria-label={t('Show')}
                    >
                        <ToggleGroupItem value="all">
                            {t('Everyone')}
                            <Badge
                                variant="neutral"
                                size="sm"
                                className="tabular"
                            >
                                {rows.length}
                            </Badge>
                        </ToggleGroupItem>
                        <ToggleGroupItem value="grade">
                            {t('To grade')}
                            <Badge
                                variant="neutral"
                                size="sm"
                                className="tabular"
                            >
                                {toGrade.length}
                            </Badge>
                        </ToggleGroupItem>
                        <ToggleGroupItem value="missing">
                            {t('Missing')}
                            <Badge
                                variant="neutral"
                                size="sm"
                                className="tabular"
                            >
                                {missing.length}
                            </Badge>
                        </ToggleGroupItem>
                    </ToggleGroup>
                    <TableSearch
                        value={query}
                        onChange={setQuery}
                        label={t('Search students')}
                        placeholder={t('Name, email or student code')}
                    />
                </div>

                <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <SortableHead
                                    sortKey="name"
                                    sort={sort}
                                    onSort={toggle}
                                >
                                    {t('Student')}
                                </SortableHead>
                                <SortableHead
                                    sortKey="status"
                                    sort={sort}
                                    onSort={toggle}
                                >
                                    {t('Status')}
                                </SortableHead>
                                <SortableHead
                                    sortKey="submittedAt"
                                    sort={sort}
                                    onSort={toggle}
                                >
                                    {t('Submitted at')}
                                </SortableHead>
                                <SortableHead
                                    sortKey="draft"
                                    sort={sort}
                                    onSort={toggle}
                                    align="right"
                                >
                                    {t('Draft')}
                                </SortableHead>
                                <SortableHead
                                    sortKey="released"
                                    sort={sort}
                                    onSort={toggle}
                                    align="right"
                                >
                                    {t('Released')}
                                </SortableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {shown.length === 0 && (
                                <TableRow>
                                    <TableCell
                                        colSpan={5}
                                        className="py-10 text-center text-muted-foreground"
                                    >
                                        {query.trim() !== ''
                                            ? t(
                                                  'No student matches ":query".',
                                                  {
                                                      query: query.trim(),
                                                  },
                                              )
                                            : t('Nobody in this list.')}
                                    </TableCell>
                                </TableRow>
                            )}
                            {shown.map((r) => (
                                <TableRow
                                    key={r.id}
                                    className="cursor-pointer"
                                    onClick={() =>
                                        router.visit(
                                            path(`submissions/${r.id}/grade`),
                                        )
                                    }
                                >
                                    <TableCell>
                                        <Link
                                            href={path(
                                                `submissions/${r.id}/grade`,
                                            )}
                                            className="font-semibold hover:text-primary"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {r.name}
                                        </Link>
                                        <p className="tabular text-xs text-muted-foreground">
                                            {r.studentCode ?? r.email}
                                        </p>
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

                <ClassComments
                    publicationId={publication.id}
                    publicComments={publicComments}
                />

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
                            <div className="max-h-48 overflow-y-auto rounded-lg border bg-surface p-3 text-sm">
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

/** Status order for sorting: work to grade first, then missing, then the rest. */
function statusRank(r: Row): number {
    if (r.state === 'submitted') {
        return 0;
    }

    if (r.missing) {
        return 1;
    }

    return (
        (
            { not_submitted: 2, returned: 3, graded: 4, excused: 5 } as Record<
                string,
                number
            >
        )[r.state] ?? 6
    );
}
