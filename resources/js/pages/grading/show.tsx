import { Head, Link, useForm } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    CircleSlash,
    RotateCcw,
    Save,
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
import { Button } from '@/components/ui/button';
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
            <Head title={`${submission.student} · ${publication.title}`} />
            <PageBody>
                <PageHeader
                    title={submission.student}
                    description={`${publication.title} · ${publication.section}`}
                    back={{
                        href: path(`publications/${publication.id}/grading`),
                        label: t('All students'),
                    }}
                    actions={
                        <nav
                            aria-label={t('Students')}
                            className="flex items-center gap-2"
                        >
                            <Button
                                variant="outline"
                                size="icon"
                                disabled={!nav.previous}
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
                            <span className="tabular text-sm text-muted-foreground">
                                {nav.position} / {nav.total}
                            </span>
                            <Button
                                variant="outline"
                                size="icon"
                                disabled={!nav.next}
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

                <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            <SubmissionStatus state={submission.state} />
                            {submission.missing && (
                                <SubmissionFlag flag="missing" />
                            )}
                            {submission.late && <SubmissionFlag flag="late" />}
                            {submission.dueAt && (
                                <DueDate at={submission.dueAt} />
                            )}
                            {submission.hasOverride && (
                                <span className="text-sm text-muted-foreground">
                                    {t('(personal due date)')}
                                </span>
                            )}
                        </div>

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
                                    <ul className="divide-y rounded-lg border bg-card">
                                        {props.quizAttempts.map((a) => (
                                            <li key={a.id}>
                                                <Link
                                                    href={path(
                                                        `quiz-attempts/${a.id}/grade`,
                                                    )}
                                                    className="flex items-center justify-between px-4 py-3 text-sm hover:bg-accent"
                                                >
                                                    <span>
                                                        {t('Attempt :n', {
                                                            n: a.number,
                                                        })}
                                                        {a.submittedAt
                                                            ? ` · ${formatDateTime(a.submittedAt)}`
                                                            : ` · ${t('In progress')}`}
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
                                className="space-y-3 rounded-lg border bg-card p-5"
                            >
                                <h2
                                    id="work-title"
                                    className="flex flex-wrap items-baseline gap-x-3 font-semibold"
                                >
                                    {t('Version :n', { n: current.number })}
                                    <span className="tabular text-sm font-normal text-muted-foreground">
                                        {formatDateTime(current.submittedAt)} ·{' '}
                                        {current.receiptCode}
                                    </span>
                                </h2>
                                {current.text && (
                                    <p className="text-sm whitespace-pre-line">
                                        {current.text}
                                    </p>
                                )}
                                <AttachmentList
                                    items={current.attachments}
                                    staff
                                />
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
                            <p className="rounded-lg bg-muted p-4 text-sm">
                                {t('Nothing submitted yet.')}
                            </p>
                        )}

                        <section
                            aria-labelledby="comments-title"
                            className="space-y-3"
                        >
                            <h2 id="comments-title" className="font-semibold">
                                {t('Private comments')}
                            </h2>
                            {props.comments.map((c) => (
                                <Comment key={c.id} comment={c} />
                            ))}
                            <CommentForm submissionId={submission.id} />
                        </section>
                    </div>

                    <aside className="space-y-6">
                        <GradePanel {...props} />
                        <Actions {...props} />
                        <section className="space-y-3">
                            <h2 className="font-semibold">
                                {t('Status history')}
                            </h2>
                            <SubmissionTimeline events={props.timeline} />
                        </section>
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

function GradePanel({ publication, submission, rubric }: Props) {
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
            className="space-y-4 rounded-lg border bg-card p-5"
        >
            <h2 id="grade-title" className="font-semibold">
                {t('Grade')}
            </h2>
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
                    className="space-y-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        points.put(path(`submissions/${submission.id}/grade`), {
                            preserveScroll: true,
                        });
                    }}
                >
                    <Label htmlFor="points">
                        {t('Points out of :max', {
                            max: formatPoints(publication.maxPoints),
                        })}
                    </Label>
                    <div className="flex gap-2">
                        <Input
                            id="points"
                            type="number"
                            min="0"
                            step="0.5"
                            inputMode="decimal"
                            value={points.data.points}
                            onChange={(e) =>
                                points.setData('points', e.target.value)
                            }
                        />
                        <Button type="submit" disabled={points.processing}>
                            <Save aria-hidden="true" />
                            {t('Save draft')}
                        </Button>
                    </div>
                    <InputError message={points.errors.points} />
                </form>
            )}
            <dl className="tabular grid grid-cols-2 gap-2 text-sm">
                <dt className="text-muted-foreground">{t('Draft')}</dt>
                <dd className="text-right font-medium">
                    {formatPoints(submission.draft)}
                </dd>
                <dt className="text-muted-foreground">{t('Released')}</dt>
                <dd className="text-right font-medium">
                    {formatPoints(submission.released)}
                </dd>
            </dl>
            <p className="text-sm text-muted-foreground">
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
        });
    };

    return (
        <section className="space-y-2">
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
                    variant="ghost"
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
                            <div className="grid gap-2">
                                <Label htmlFor="due_at">
                                    {t('New due date')}
                                </Label>
                                <Input
                                    id="due_at"
                                    type="datetime-local"
                                    value={form.data.due_at}
                                    onChange={(e) =>
                                        form.setData('due_at', e.target.value)
                                    }
                                    required={dialog === 'return'}
                                />
                                <InputError message={errors.due_at} />
                            </div>
                        )}
                        <div className="grid gap-2">
                            <Label htmlFor="reason">
                                {dialog === 'return'
                                    ? t('Note to the student (optional)')
                                    : t('Reason')}
                            </Label>
                            <Textarea
                                id="reason"
                                rows={3}
                                value={form.data.reason}
                                onChange={(e) =>
                                    form.setData('reason', e.target.value)
                                }
                                required={dialog !== 'return'}
                            />
                            <InputError message={errors.reason} />
                        </div>
                        {dialog === 'unexcuse' && (
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.data.confirm_missing}
                                    onChange={(e) =>
                                        form.setData(
                                            'confirm_missing',
                                            e.target.checked,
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
            />
            <Button
                size="sm"
                type="submit"
                disabled={form.data.body.trim() === ''}
            >
                {t('Send privately')}
            </Button>
        </form>
    );
}
