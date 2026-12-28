import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Award,
    ChevronDown,
    History,
    Info,
    LoaderCircle,
    Lock,
    Plus,
    ReceiptText,
    Send,
    Trash2,
    TriangleAlert,
    Undo2,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { AccountIndicator } from '@/components/lms/account-indicator';
import { ClassComments } from '@/components/lms/class-comments';
import { Comment } from '@/components/lms/comment';
import type { CommentData } from '@/components/lms/comment';
import { DueDate } from '@/components/lms/due-date';
import { FileUploader } from '@/components/lms/file-uploader';
import type { UploadPending } from '@/components/lms/file-uploader';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { SubmissionTimeline } from '@/components/lms/submission-timeline';
import type { TimelineEvent } from '@/components/lms/submission-timeline';
import { VisibilityNote } from '@/components/lms/visibility-note';
import { PageBody, PageHeader, Section } from '@/components/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/ui-kit/field';
import { notify, notifyFirstError } from '@/lib/notify';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import type { AttachmentData } from '@/types';
import type { UploadedFile } from '@/lib/upload';
import { AttachmentList } from '@/components/lms/attachment-list';

type Version = {
    id: number;
    number: number;
    submittedAt: string;
    receiptCode: string;
    text: string | null;
    attachments: AttachmentData[];
};
type RubricRow = {
    title: string;
    description: string | null;
    max: string;
    points: string;
    level: string | null;
    comment: string | null;
};
type Props = {
    assignment: {
        id: number;
        title: string;
        instructions: string | null;
        maxPoints: string | null;
        type: string;
        materials: AttachmentData[];
    };
    publication: {
        id: number;
        section: string;
        course: string;
        courseSectionId: number;
        dueAt: string | null;
        closesAt: string | null;
        closed: boolean;
    };
    submission: {
        id: number | null;
        state: SubmissionState;
        late: boolean;
        missing: boolean;
        canWithdraw: boolean;
        canSubmit: boolean;
        grade: {
            points: string;
            releasedAt: string;
            rubric: RubricRow[] | null;
        } | null;
    };
    versions: Version[];
    timeline: TimelineEvent[];
    notice: {
        kind: 'returned' | 'excused';
        reason: string | null;
        actor: string;
        at: string;
        newDueAt: string | null;
    } | null;
    privateComments: CommentData[];
    publicComments?: CommentData[];
};

/**
 * Assignment detail for students: status, due date, submit button and who can
 * see the work, first (spec screen table, P1, P10).
 */
export default function AssignmentShow(props: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const { auth } = usePage().props;
    const { assignment, publication, submission, versions } = props;

    return (
        <>
            <Head title={assignment.title} />
            <PageBody>
                <PageHeader
                    back={{
                        href: path(`sections/${publication.courseSectionId}`),
                        label: publication.course,
                    }}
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
                    title={assignment.title}
                    meta={
                        <>
                            <SubmissionStatus state={submission.state} />
                            {submission.missing && (
                                <SubmissionFlag flag="missing" />
                            )}
                            {submission.late && <SubmissionFlag flag="late" />}
                            {publication.dueAt ? (
                                <DueDate at={publication.dueAt} />
                            ) : (
                                <Badge variant="neutral">
                                    {t('No due date')}
                                </Badge>
                            )}
                            {assignment.maxPoints && (
                                <Badge variant="outline" className="tabular">
                                    {t(':points pts', {
                                        points: formatPoints(
                                            assignment.maxPoints,
                                        ),
                                    })}
                                </Badge>
                            )}
                        </>
                    }
                />

                {props.notice && <SubmissionNotice notice={props.notice} />}

                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
                    <div className="order-2 space-y-8 lg:order-1">
                        {(assignment.instructions ||
                            assignment.materials.length > 0) && (
                            <section
                                aria-labelledby="instructions-title"
                                className="space-y-5 rounded-xl border bg-card p-5 shadow-xs"
                            >
                                <h2
                                    id="instructions-title"
                                    className="font-semibold"
                                >
                                    {t('Instructions')}
                                </h2>
                                {assignment.instructions && (
                                    <p className="max-w-prose whitespace-pre-line">
                                        {assignment.instructions}
                                    </p>
                                )}
                                {assignment.materials.length > 0 && (
                                    <AttachmentList
                                        title={t('Materials')}
                                        items={assignment.materials}
                                    />
                                )}
                            </section>
                        )}

                        {versions.length > 0 && (
                            <Section
                                id="versions-title"
                                title={t('What you submitted')}
                            >
                                <ol className="space-y-3">
                                    {versions.map((v, index) => (
                                        <li
                                            key={v.id}
                                            className="rounded-xl border bg-card p-4 shadow-xs"
                                        >
                                            <div className="flex flex-wrap items-center gap-2 text-sm">
                                                <Badge
                                                    variant={
                                                        index === 0
                                                            ? 'default'
                                                            : 'neutral'
                                                    }
                                                >
                                                    {t('Version :n', {
                                                        n: v.number,
                                                    })}
                                                </Badge>
                                                <time
                                                    className="tabular text-muted-foreground"
                                                    dateTime={v.submittedAt}
                                                >
                                                    {formatDateTime(
                                                        v.submittedAt,
                                                    )}
                                                </time>
                                                <Link
                                                    href={path(
                                                        `receipts/${v.id}`,
                                                    )}
                                                    className="tabular ml-auto inline-flex items-center gap-1 rounded-md font-semibold text-primary hover:underline"
                                                >
                                                    <ReceiptText
                                                        aria-hidden="true"
                                                        className="size-4"
                                                    />
                                                    {v.receiptCode}
                                                </Link>
                                            </div>
                                            {v.text && (
                                                <p className="mt-3 text-sm whitespace-pre-line">
                                                    {v.text}
                                                </p>
                                            )}
                                            {v.attachments.length > 0 && (
                                                <div className="mt-3">
                                                    <AttachmentList
                                                        items={v.attachments}
                                                    />
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ol>
                            </Section>
                        )}

                        <ClassComments
                            publicationId={publication.id}
                            publicComments={props.publicComments}
                        />
                    </div>

                    {/* The one card that matters most: state, score and the submit action. */}
                    <aside className="order-1 space-y-4 lg:sticky lg:top-20 lg:order-2 lg:self-start">
                        <section
                            aria-labelledby="submit-title"
                            className="space-y-5 rounded-xl border bg-card p-5 shadow-sm"
                        >
                            <div className="flex items-center justify-between gap-3">
                                <h2
                                    id="submit-title"
                                    className="text-lg font-semibold"
                                >
                                    {t('Your work')}
                                </h2>
                                <SubmissionStatus state={submission.state} />
                            </div>

                            {submission.grade && (
                                <div className="flex items-center gap-3 rounded-lg bg-status-graded-soft p-3">
                                    <Award
                                        aria-hidden="true"
                                        className="size-5 text-status-graded"
                                    />
                                    <p className="tabular text-sm">
                                        <span className="text-2xl font-semibold text-status-graded">
                                            {formatPoints(
                                                submission.grade.points,
                                            )}
                                        </span>{' '}
                                        <span className="text-muted-foreground">
                                            /{' '}
                                            {formatPoints(assignment.maxPoints)}
                                        </span>
                                    </p>
                                </div>
                            )}

                            {submission.grade?.rubric && (
                                <RubricResult rows={submission.grade.rubric} />
                            )}

                            {submission.canSubmit ? (
                                <SubmitForm
                                    publicationId={publication.id}
                                    email={auth.user.email}
                                />
                            ) : (
                                publication.closed &&
                                submission.state === 'not_submitted' && (
                                    <Alert variant="warning">
                                        <Lock aria-hidden="true" />
                                        <AlertDescription>
                                            {t(
                                                'This assignment is closed. Ask your instructor if you need more time.',
                                            )}
                                        </AlertDescription>
                                    </Alert>
                                )
                            )}

                            {submission.canWithdraw && (
                                <WithdrawButton
                                    publicationId={publication.id}
                                />
                            )}
                        </section>

                        <PrivateComments
                            publicationId={publication.id}
                            privateComments={props.privateComments}
                        />

                        <details className="group rounded-xl border bg-card shadow-xs">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 font-semibold">
                                <span className="flex items-center gap-2">
                                    <History
                                        aria-hidden="true"
                                        className="size-4 text-muted-foreground"
                                    />
                                    {t('Status history')}
                                </span>
                                <ChevronDown
                                    aria-hidden="true"
                                    className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
                                />
                            </summary>
                            <div className="border-t p-4">
                                {props.timeline.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        {t('Nothing submitted yet.')}
                                    </p>
                                ) : (
                                    <SubmissionTimeline
                                        events={props.timeline}
                                    />
                                )}
                            </div>
                        </details>
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

function SubmitForm({
    publicationId,
    email,
}: {
    publicationId: number;
    email: string;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [confirmEmpty, setConfirmEmpty] = useState(false);
    const [pending, setPending] = useState<UploadPending>({
        uploading: 0,
        failed: 0,
    });
    const form = useForm({
        text: '',
        files: [] as UploadedFile[],
        links: [] as { url: string; title: string }[],
    });

    const send = (allowEmpty: boolean) => {
        form.transform((data) => ({
            text: data.text,
            file_ids: data.files.map((f) => f.id),
            links: data.links.filter((l) => l.url.trim() !== ''),
            confirm_empty: allowEmpty,
        }));
        form.post(path(`assignments/${publicationId}/submit`), {
            preserveScroll: true,
            onError: (errors) => {
                if ('empty' in errors) {
                    setConfirmEmpty(true);

                    return;
                }

                // Errors not tied to the file field (closed, already submitted) are toasts.
                const other = Object.entries(errors).find(
                    ([key]) => key !== 'files',
                );

                if (other) {
                    notify.error(String(other[1]));
                }
            },
        });
    };

    const errors = form.errors as Record<string, string | undefined>;

    return (
        <div className="space-y-4">
            <AccountIndicator email={email} />
            <FileUploader
                value={form.data.files}
                onChange={(files) => form.setData('files', files)}
                onPendingChange={setPending}
            />
            <InputError message={errors.files} />

            <div className="space-y-2">
                {form.data.links.map((link, i) => (
                    <div key={i} className="flex items-center gap-2">
                        <Input
                            aria-label={t('Link')}
                            type="url"
                            placeholder="https://"
                            value={link.url}
                            onChange={(e) =>
                                form.setData(
                                    'links',
                                    form.data.links.map((l, j) =>
                                        j === i
                                            ? { ...l, url: e.target.value }
                                            : l,
                                    ),
                                )
                            }
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('Remove link')}
                            onClick={() =>
                                form.setData(
                                    'links',
                                    form.data.links.filter((_, j) => j !== i),
                                )
                            }
                        >
                            <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                    </div>
                ))}
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                        form.setData('links', [
                            ...form.data.links,
                            { url: '', title: '' },
                        ])
                    }
                >
                    <Plus aria-hidden="true" />
                    {t('Add a link')}
                </Button>
            </div>

            <Field
                label={t('Text answer or note to the instructor')}
                htmlFor="text"
            >
                <Textarea
                    id="text"
                    rows={3}
                    value={form.data.text}
                    onChange={(e) => form.setData('text', e.target.value)}
                />
            </Field>

            <div className="space-y-2">
                {/* A file still uploading (or failed) would be left out: wait for it. */}
                <Button
                    size="lg"
                    className="w-full"
                    onClick={() => send(false)}
                    disabled={
                        form.processing ||
                        pending.uploading > 0 ||
                        pending.failed > 0
                    }
                >
                    {pending.uploading > 0 ? (
                        <>
                            <LoaderCircle
                                aria-hidden="true"
                                className="animate-spin"
                            />
                            {t('Waiting for files to upload')}
                        </>
                    ) : pending.failed > 0 ? (
                        <>
                            <TriangleAlert aria-hidden="true" />
                            {t('Remove the failed file first')}
                        </>
                    ) : (
                        <>
                            <Send aria-hidden="true" />
                            {t('Submit')}
                        </>
                    )}
                </Button>
                <VisibilityNote />
            </div>

            {/* SUB-2: warn before an empty submission. */}
            <AlertDialog open={confirmEmpty} onOpenChange={setConfirmEmpty}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Nothing is attached')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'Your instructor will see an empty submission. Submit anyway, or go back and attach your work.',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('Go back')}</AlertDialogCancel>
                        <AlertDialogAction onClick={() => send(true)}>
                            {t('Submit empty')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function WithdrawButton({ publicationId }: { publicationId: number }) {
    const t = useT();
    const path = useInstitutionPath();
    const [open, setOpen] = useState(false);

    return (
        <>
            <Button
                variant="outline"
                className="w-full"
                onClick={() => setOpen(true)}
            >
                <Undo2 aria-hidden="true" />
                {t('Withdraw submission')}
            </Button>
            {/* SUB-5: say what happens before confirming. */}
            <AlertDialog open={open} onOpenChange={setOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Withdraw this submission?')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'The status goes back to "Not submitted" and you must submit again before the due date. Your earlier version and receipt are kept.',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() =>
                                router.post(
                                    path(
                                        `assignments/${publicationId}/withdraw`,
                                    ),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {t('Withdraw')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

/** Private comments: only the student and teaching staff (COM-1, purple surface). */
function PrivateComments({
    publicationId,
    privateComments,
}: {
    publicationId: number;
    privateComments: CommentData[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ body: '' });

    return (
        <section
            aria-labelledby="private-title"
            className="space-y-3 rounded-xl border border-private/25 bg-private-soft p-4"
        >
            <div className="space-y-0.5">
                <h2
                    id="private-title"
                    className="flex items-center gap-2 font-semibold text-private"
                >
                    <Lock aria-hidden="true" className="size-4" />
                    {t('Private comments')}
                </h2>
                <p className="text-sm text-muted-foreground">
                    {t('Only you and the teaching staff see these.')}
                </p>
            </div>
            <form
                className="space-y-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(
                        path(`assignments/${publicationId}/private-comments`),
                        {
                            preserveScroll: true,
                            onSuccess: () => form.reset(),
                            onError: notifyFirstError,
                        },
                    );
                }}
            >
                <Label htmlFor="private-body" className="sr-only">
                    {t('Private comment')}
                </Label>
                <Textarea
                    id="private-body"
                    rows={2}
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    aria-invalid={!!form.errors.body || undefined}
                />
                <InputError message={form.errors.body} />
                <Button
                    size="sm"
                    type="submit"
                    disabled={form.data.body.trim() === ''}
                >
                    <Send aria-hidden="true" />
                    {t('Send privately')}
                </Button>
            </form>
            {/* Newest first under the box, so the box stays in place. */}
            {[...privateComments].reverse().map((c) => (
                <Comment key={c.id} comment={c} />
            ))}
        </section>
    );
}

/**
 * Returned for revision (or excused): the reason at the top of the page, so
 * the student sees it without opening the submission history.
 */
function SubmissionNotice({
    notice,
}: {
    notice: NonNullable<Props['notice']>;
}) {
    const t = useT();
    const returned = notice.kind === 'returned';
    const Icon = returned ? Undo2 : Info;

    return (
        <Alert variant={returned ? 'warning' : 'info'}>
            <Icon aria-hidden="true" />
            <AlertTitle className="font-semibold">
                {returned
                    ? t('Returned to you for revision')
                    : t('You are excused from this assignment')}
            </AlertTitle>
            <AlertDescription className="space-y-1.5">
                {notice.reason && (
                    <p className="whitespace-pre-line text-foreground">
                        {notice.reason}
                    </p>
                )}
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span>{t('By :name', { name: notice.actor })}</span>
                    <span>{formatDateTime(notice.at)}</span>
                    {returned && notice.newDueAt && (
                        <span className="font-medium text-foreground">
                            {t('New due date: :date', {
                                date: formatDateTime(notice.newDueAt),
                            })}
                        </span>
                    )}
                </p>
            </AlertDescription>
        </Alert>
    );
}

/** The released score per rubric criterion, with the level and the grader's note. */
function RubricResult({ rows }: { rows: RubricRow[] }) {
    const t = useT();

    return (
        <section aria-labelledby="rubric-result-title" className="space-y-2">
            <h3
                id="rubric-result-title"
                className="text-sm font-semibold text-muted-foreground"
            >
                {t('Score by rubric')}
            </h3>
            <ul className="divide-y rounded-lg border">
                {rows.map((row, i) => {
                    const ratio =
                        Number(row.max) > 0
                            ? Number(row.points) / Number(row.max)
                            : 0;

                    return (
                        <li key={i} className="space-y-1.5 p-3">
                            <div className="flex items-start justify-between gap-3">
                                <p className="min-w-0 text-sm font-medium">
                                    {row.title}
                                </p>
                                <p className="tabular shrink-0 text-sm">
                                    <span className="font-semibold">
                                        {formatPoints(row.points)}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {' '}
                                        / {formatPoints(row.max)}
                                    </span>
                                </p>
                            </div>
                            <div
                                aria-hidden="true"
                                className="h-1.5 overflow-hidden rounded-full bg-secondary"
                            >
                                <div
                                    className="h-full rounded-full bg-status-graded"
                                    style={{
                                        width: `${Math.min(100, Math.max(0, ratio * 100))}%`,
                                    }}
                                />
                            </div>
                            {row.level && (
                                <Badge variant="neutral" size="sm">
                                    {row.level}
                                </Badge>
                            )}
                            {row.comment && (
                                <p className="text-sm whitespace-pre-line text-muted-foreground">
                                    {row.comment}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
