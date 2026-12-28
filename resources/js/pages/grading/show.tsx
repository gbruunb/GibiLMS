import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleSlash,
    History,
    Info,
    Lock,
    RotateCcw,
    Save,
    Send,
} from 'lucide-react';
import { useState } from 'react';
import { AttachmentList } from '@/components/lms/attachment-list';
import InputError from '@/components/input-error';
import { Comment } from '@/components/lms/comment';
import type { CommentData } from '@/components/lms/comment';
import { DueDate } from '@/components/lms/due-date';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { SubmissionTimeline } from '@/components/lms/submission-timeline';
import type { TimelineEvent } from '@/components/lms/submission-timeline';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui-kit/field';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifyFirstError } from '@/lib/notify';
import { useInstitutionPath } from '@/lib/institution';
import type { AttachmentData } from '@/types';
import type { PublicationData } from './index';

type Props = {
    publication: PublicationData;
    submission: {
        id: number;
        student: string;
        email: string;
        state: SubmissionState;
        late: boolean;
        missing: boolean;
        dueAt: string | null;
        hasOverride: boolean;
        excusedFrom: SubmissionState | null;
        draft: string | null;
        released: string | null;
        releasedAt: string | null;
    };
    versions: {
        id: number;
        number: number;
        submittedAt: string;
        receiptCode: string;
        text: string | null;
        attachments: AttachmentData[];
    }[];
    rubric: {
        id: number;
        title: string;
        description: string | null;
        points: string;
        score: string | null;
        comment: string | null;
    }[];
    timeline: TimelineEvent[];
    comments: CommentData[];
    nav: {
        position: number | null;
        total: number;
        previous: number | null;
        next: number | null;
    };
    quizAttempts:
        | {
              id: number;
              number: number;
              submittedAt: string | null;
              autoPoints: string | null;
          }[]
        | null;
    can: { release: boolean; excuse: boolean };
};

/** One page: the work, rubric, score, comments and "next student" (GRD-1). */
export default function GradingShow(props: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const { publication, submission, versions, nav } = props;
    const current = versions[0];

    return (
        <>
            <Head title={`${publication.title} (${submission.student})`} />
            <PageBody>
                <PageHeader
                    title={submission.student}
                    eyebrow={
                        <>
                            <span className="truncate">
                                {publication.title}
                            </span>
                            <Badge variant="neutral" size="sm">
                                {publication.section}
                            </Badge>
                        </>
                    }
                    meta={
                        <>
                            <SubmissionStatus state={submission.state} />
                            {submission.missing && (
                                <SubmissionFlag flag="missing" />
                            )}
                            {submission.late && <SubmissionFlag flag="late" />}
                            {submission.dueAt && (
                                <DueDate at={submission.dueAt} />
                            )}
                            {submission.hasOverride && (
                                <Badge variant="warning">
                                    {t('(personal due date)')}
                                </Badge>
                            )}
                        </>
                    }
                    back={{
                        href: path(`publications/${publication.id}/grading`),
                        label: t('All students'),
                    }}
                    actions={
                        <nav
                            aria-label={t('Students')}
                            className="flex items-center gap-1 rounded-lg border bg-card p-1 shadow-xs"
                        >
                            <Button
                                variant="outline"
                                size="icon"
                                className={
                                    nav.previous ? undefined : 'invisible'
                                }
                                aria-hidden={!nav.previous || undefined}
                                asChild={!!nav.previous}
                                aria-label={t('Previous student')}
                            >
                                {nav.previous ? (
                                    <Link
                                        href={path(
                                            `submissions/${nav.previous}/grade`,
                                        )}
                                    >
                                        <ChevronLeft aria-hidden="true" />
                                    </Link>
                                ) : (
                                    <ChevronLeft aria-hidden="true" />
                                )}
                            </Button>
                            <span className="tabular min-w-14 px-1 text-center text-sm font-semibold">
                                {nav.position} / {nav.total}
                            </span>
                            <Button
                                variant="outline"
                                size="icon"
                                className={nav.next ? undefined : 'invisible'}
                                aria-hidden={!nav.next || undefined}
                                asChild={!!nav.next}
                                aria-label={t('Next student')}
                            >
                                {nav.next ? (
                                    <Link
                                        href={path(
                                            `submissions/${nav.next}/grade`,
                                        )}
                                    >
                                        <ChevronRight aria-hidden="true" />
                                    </Link>
                                ) : (
                                    <ChevronRight aria-hidden="true" />
                                )}
                            </Button>
                        </nav>
                    }
                />

                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
                    <div className="space-y-6">
                        {props.quizAttempts && (
                            <section
                                aria-labelledby="attempts-title"
                                className="space-y-2"
                            >
                                <h2
                                    id="attempts-title"
                                    className="font-semibold"
                                >
                                    {t('Quiz attempts')}
                                </h2>
                                {props.quizAttempts.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        {t('Not started yet.')}
                                    </p>
                                ) : (
                                    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                        {props.quizAttempts.map((a) => (
                                            <li key={a.id}>
                                                <Link
                                                    href={path(
                                                        `quiz-attempts/${a.id}/grade`,
                                                    )}
                                                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-accent/70 active:bg-accent"
                                                >
                                                    <span className="grid">
                                                        <span className="font-medium">
                                                            {t('Attempt :n', {
                                                                n: a.number,
                                                            })}
                                                        </span>
                                                        <span className="text-xs text-muted-foreground">
                                                            {a.submittedAt
                                                                ? formatDateTime(
                                                                      a.submittedAt,
                                                                  )
                                                                : t(
                                                                      'In progress',
                                                                  )}
                                                        </span>
                                                    </span>
                                                    <span className="tabular">
                                                        {t(
                                                            'Auto-graded: :points',
                                                            {
                                                                points: formatPoints(
                                                                    a.autoPoints,
                                                                ),
                                                            },
                                                        )}
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        )}

                        {props.quizAttempts ? null : current ? (
                            <section
                                aria-labelledby="work-title"
                                className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
                            >
                                <h2
                                    id="work-title"
                                    className="flex flex-wrap items-center gap-2 font-semibold"
                                >
                                    <Badge>
                                        {t('Version :n', { n: current.number })}
                                    </Badge>
                                    <span className="tabular text-sm font-normal text-muted-foreground">
                                        {formatDateTime(current.submittedAt)}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="tabular ml-auto"
                                    >
                                        {current.receiptCode}
                                    </Badge>
                                </h2>
                                {current.text && (
                                    <p className="rounded-lg bg-surface p-3 text-sm whitespace-pre-line">
                                        {current.text}
                                    </p>
                                )}
                                <AttachmentList items={current.attachments} />
                                {versions.length > 1 && (
                                    <p className="text-sm text-muted-foreground">
                                        {t(
                                            ':count earlier versions are kept in the history.',
                                            { count: versions.length - 1 },
                                        )}
                                    </p>
                                )}
                            </section>
                        ) : (
                            <div className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
                                {t('Nothing submitted yet.')}
                            </div>
                        )}

                        <section
                            aria-labelledby="comments-title"
                            className="space-y-3 rounded-xl border border-private/25 bg-private-soft p-4"
                        >
                            <h2
                                id="comments-title"
                                className="flex items-center gap-2 font-semibold text-private"
                            >
                                <Lock aria-hidden="true" className="size-4" />
                                {t('Private comments')}
                            </h2>
                            <CommentForm submissionId={submission.id} />
                            {/* Newest first under the box, so the box stays in place. */}
                            {[...props.comments].reverse().map((c) => (
                                <Comment key={c.id} comment={c} />
                            ))}
                        </section>
                    </div>

                    <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
                        <GradePanel {...props} />
                        <Actions {...props} />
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
                                <SubmissionTimeline events={props.timeline} />
                            </div>
                        </details>
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

function GradePanel({ publication, submission, rubric, nav }: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const points = useForm({ points: submission.draft ?? '' });
    const scores = useForm({
        scores: Object.fromEntries(
            rubric.map((c) => [
                c.id,
                { points: c.score ?? '', comment: c.comment ?? '' },
            ]),
        ) as Record<number, { points: string; comment: string }>,
    });

    return (
        <section
            aria-labelledby="grade-title"
            className="space-y-4 rounded-xl border bg-card p-5 shadow-sm"
        >
            <div className="flex items-center justify-between gap-2">
                <h2 id="grade-title" className="text-lg font-semibold">
                    {t('Grade')}
                </h2>
                <div className="flex gap-1.5">
                    <Badge variant="neutral" className="tabular">
                        {t('Draft')} {formatPoints(submission.draft)}
                    </Badge>
                    <Badge
                        variant={
                            submission.released !== null ? 'success' : 'outline'
                        }
                        className="tabular"
                    >
                        {t('Released')} {formatPoints(submission.released)}
                    </Badge>
                </div>
            </div>
            {rubric.length > 0 ? (
                <form
                    className="space-y-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        scores.put(
                            path(`submissions/${submission.id}/rubric`),
                            { preserveScroll: true },
                        );
                    }}
                >
                    {rubric.map((c) => (
                        <div key={c.id} className="space-y-1.5">
                            <Label
                                htmlFor={`c-${c.id}`}
                                className="flex justify-between gap-2"
                            >
                                <span>{c.title}</span>
                                <span className="tabular text-muted-foreground">
                                    / {formatPoints(c.points)}
                                </span>
                            </Label>
                            <Input
                                id={`c-${c.id}`}
                                type="number"
                                min="0"
                                max={c.points}
                                step="0.5"
                                inputMode="decimal"
                                value={scores.data.scores[c.id]?.points ?? ''}
                                onChange={(e) =>
                                    scores.setData('scores', {
                                        ...scores.data.scores,
                                        [c.id]: {
                                            ...scores.data.scores[c.id],
                                            points: e.target.value,
                                        },
                                    })
                                }
                            />
                        </div>
                    ))}
                    <InputError
                        message={
                            (scores.errors as Record<string, string>).rubric
                        }
                    />
                    <Button
                        type="submit"
                        size="sm"
                        disabled={scores.processing}
                    >
                        <Save aria-hidden="true" />
                        {t('Save rubric scores')}
                    </Button>
                </form>
            ) : (
                <form
                    className="space-y-3"
                    onSubmit={(e) => {
                        e.preventDefault();
                        // "Save and next" keeps the grader in one flow: one click per student.
                        const goNext =
                            (e.nativeEvent as SubmitEvent).submitter?.dataset
                                .next === '1' && nav.next !== null;
                        points.put(path(`submissions/${submission.id}/grade`), {
                            preserveScroll: true,
                            onSuccess: () => {
                                if (goNext) {
                                    router.visit(
                                        path(`submissions/${nav.next}/grade`),
                                    );
                                }
                            },
                        });
                    }}
                >
                    <Label htmlFor="points">
                        {t('Points out of :max', {
                            max: formatPoints(publication.maxPoints),
                        })}
                    </Label>
                    <Input
                        id="points"
                        type="number"
                        min="0"
                        step="0.5"
                        inputMode="decimal"
                        className="tabular h-12 text-xl font-semibold"
                        value={points.data.points}
                        onChange={(e) =>
                            points.setData('points', e.target.value)
                        }
                        aria-invalid={points.errors.points ? true : undefined}
                    />
                    <InputError message={points.errors.points} />
                    {/* "Save and next" comes first in the DOM, so Enter in the field triggers it
                        (implicit submission uses the first submit button); CSS shows it on the right. */}
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                        {nav.next !== null && (
                            <Button
                                type="submit"
                                data-next="1"
                                className="sm:order-2 lg:order-none xl:order-2"
                                disabled={points.processing}
                            >
                                {t('Save and next')}
                                <ChevronRight aria-hidden="true" />
                            </Button>
                        )}
                        <Button
                            type="submit"
                            variant="outline"
                            className="sm:order-1 lg:order-none xl:order-1"
                            disabled={points.processing}
                        >
                            <Save aria-hidden="true" />
                            {t('Save draft')}
                        </Button>
                    </div>
                </form>
            )}
            <p className="flex gap-2 rounded-lg bg-surface p-3 text-xs text-muted-foreground">
                <Info aria-hidden="true" className="size-4 shrink-0" />
                {t(
                    'Students only see released grades. Release from the list of all students.',
                )}
            </p>
        </section>
    );
}

function Actions({ submission, can }: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [dialog, setDialog] = useState<
        'return' | 'excuse' | 'unexcuse' | null
    >(null);
    const form = useForm({ due_at: '', reason: '', confirm_missing: false });
    const canReturn =
        submission.state === 'submitted' || submission.state === 'graded';
    const errors = form.errors as Record<string, string | undefined>;

    const send = (url: string) => {
        form.transform((d) => ({
            ...d,
            due_at: d.due_at ? new Date(d.due_at).toISOString() : null,
        }));
        form.post(path(url), {
            preserveScroll: true,
            onSuccess: () => {
                setDialog(null);
                form.reset();
            },
            onError: notifyFirstError,
        });
    };

    return (
        <section className="grid gap-2 rounded-xl border bg-card p-4 shadow-xs">
            {canReturn && (
                <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setDialog('return')}
                >
                    <RotateCcw aria-hidden="true" />
                    {submission.state === 'graded'
                        ? t('Reopen for revision')
                        : t('Return for revision')}
                </Button>
            )}
            {can.excuse && submission.state !== 'excused' && (
                <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setDialog('excuse')}
                >
                    <CircleSlash aria-hidden="true" />
                    {t('Excuse')}
                </Button>
            )}
            {can.excuse && submission.state === 'excused' && (
                <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setDialog('unexcuse')}
                >
                    {t('Lift excuse')}
                </Button>
            )}

            <Dialog
                open={dialog !== null}
                onOpenChange={(o) => !o && setDialog(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {
                                {
                                    return: t('Return for revision'),
                                    excuse: t('Excuse this work'),
                                    unexcuse: t('Lift the excuse'),
                                }[dialog ?? 'return']
                            }
                        </DialogTitle>
                        <DialogDescription>
                            {
                                {
                                    return: t(
                                        'The student gets a new personal due date and can submit a new version. Earlier versions stay.',
                                    ),
                                    excuse: t(
                                        'The work no longer counts in totals and is never shown as missing. Submitted work and grades are kept.',
                                    ),
                                    unexcuse: t(
                                        'The status goes back to what it was before. If that is "Not submitted" and the due date has passed, set a new due date or confirm it is missing.',
                                    ),
                                }[dialog ?? 'return']
                            }
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        {(dialog === 'return' || dialog === 'unexcuse') && (
                            <Field
                                label={t('New due date')}
                                htmlFor="due_at"
                                error={errors.due_at}
                            >
                                <Input
                                    id="due_at"
                                    type="datetime-local"
                                    value={form.data.due_at}
                                    onChange={(e) =>
                                        form.setData('due_at', e.target.value)
                                    }
                                    required={dialog === 'return'}
                                />
                            </Field>
                        )}
                        <Field
                            label={
                                dialog === 'return'
                                    ? t('Note to the student (optional)')
                                    : t('Reason')
                            }
                            htmlFor="reason"
                            error={errors.reason}
                        >
                            <Textarea
                                id="reason"
                                rows={3}
                                value={form.data.reason}
                                onChange={(e) =>
                                    form.setData('reason', e.target.value)
                                }
                                required={dialog !== 'return'}
                            />
                        </Field>
                        {dialog === 'unexcuse' && (
                            <label className="flex items-center gap-2.5 text-sm">
                                <Checkbox
                                    checked={form.data.confirm_missing}
                                    onCheckedChange={(v) =>
                                        form.setData(
                                            'confirm_missing',
                                            v === true,
                                        )
                                    }
                                />
                                {t(
                                    'Confirm it is missing instead of setting a new date',
                                )}
                            </label>
                        )}
                        <InputError message={errors.decision} />
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setDialog(null)}
                        >
                            {t('Cancel')}
                        </Button>
                        <Button
                            disabled={form.processing}
                            onClick={() =>
                                send(`submissions/${submission.id}/${dialog}`)
                            }
                        >
                            {t('Confirm')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </section>
    );
}

function CommentForm({ submissionId }: { submissionId: number }) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ body: '' });

    return (
        <form
            className="space-y-2"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(path(`submissions/${submissionId}/comments`), {
                    preserveScroll: true,
                    onSuccess: () => form.reset(),
                    onError: notifyFirstError,
                });
            }}
        >
            <Label htmlFor="comment" className="sr-only">
                {t('Private comment')}
            </Label>
            <Textarea
                id="comment"
                rows={3}
                value={form.data.body}
                onChange={(e) => form.setData('body', e.target.value)}
                placeholder={t('Feedback only this student sees')}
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
    );
}
