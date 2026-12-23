import { Head, useForm } from '@inertiajs/react';
import { Check, Save } from 'lucide-react';
import InputError from '@/components/input-error';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

type Question = {
    id: number;
    type: string;
    prompt: string;
    points: string;
    options: { id: number; label: string; isCorrect?: boolean }[];
    acceptedAnswers: string[] | null;
};
type Props = {
    attempt: {
        id: number;
        number: number;
        startedAt: string;
        submittedAt: string | null;
        autoPoints: string | null;
    };
    student: { id: number; name: string };
    submissionId: number;
    quiz: { title: string; maxPoints: string | null; publicationId: number };
    questions: Question[];
    answers: Record<
        number,
        { answer: unknown; points: string | null; needsReview: boolean }
    >;
    answerIds: Record<number, number>;
    override: { extraMinutes: number; extraAttempts: number };
};

/** Every answer with the key; essays are scored here (QUIZ-6), extra time per student (QUIZ-9). */
export default function QuizGrade({
    attempt,
    student,
    submissionId,
    quiz,
    questions,
    answers,
    answerIds,
    override,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const extra = useForm({
        extra_minutes: override.extraMinutes,
        extra_attempts: override.extraAttempts,
    });

    return (
        <>
            <Head title={`${student.name} · ${quiz.title}`} />
            <PageBody>
                <PageHeader
                    title={student.name}
                    description={`${quiz.title} · ${t('Attempt :n', { n: attempt.number })}${attempt.submittedAt ? ` · ${formatDateTime(attempt.submittedAt)}` : ''}`}
                    back={{
                        href: path(`submissions/${submissionId}/grade`),
                        label: t('Grading'),
                    }}
                />
                <div className="grid gap-8 lg:grid-cols-[1fr_18rem]">
                    <ol className="space-y-4">
                        {questions.map((q, i) => {
                            const a = answers[q.id];
                            const chosen = Array.isArray(a?.answer)
                                ? (a.answer as number[])
                                : [a?.answer];

                            return (
                                <li
                                    key={q.id}
                                    className="rounded-lg border bg-card p-5"
                                >
                                    <div className="flex justify-between gap-4">
                                        <p className="font-medium">
                                            <span className="tabular mr-2 text-muted-foreground">
                                                {i + 1}.
                                            </span>
                                            {q.prompt}
                                        </p>
                                        <span className="tabular shrink-0 text-sm">
                                            {a?.needsReview
                                                ? t('Needs grading')
                                                : `${formatPoints(a?.points)} / ${formatPoints(q.points)}`}
                                        </span>
                                    </div>
                                    {q.options.length > 0 ? (
                                        <ul className="mt-3 space-y-1.5 text-sm">
                                            {q.options.map((o) => (
                                                <li
                                                    key={o.id}
                                                    className="flex items-center gap-2"
                                                >
                                                    {o.isCorrect ? (
                                                        <Check
                                                            aria-label={t(
                                                                'Correct answer',
                                                            )}
                                                            className="size-4 text-status-graded"
                                                        />
                                                    ) : (
                                                        <span className="size-4" />
                                                    )}
                                                    <span
                                                        className={
                                                            chosen.includes(
                                                                o.id,
                                                            )
                                                                ? 'font-semibold underline'
                                                                : ''
                                                        }
                                                    >
                                                        {o.label}
                                                    </span>
                                                    {chosen.includes(o.id) && (
                                                        <span className="text-muted-foreground">
                                                            ({t('chosen')})
                                                        </span>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <div className="mt-3 space-y-2 text-sm">
                                            <p className="rounded-md bg-muted p-3 whitespace-pre-line">
                                                {typeof a?.answer ===
                                                    'string' && a.answer
                                                    ? a.answer
                                                    : t('No answer')}
                                            </p>
                                            {q.acceptedAnswers &&
                                                q.acceptedAnswers.length >
                                                    0 && (
                                                    <p className="text-muted-foreground">
                                                        {t(
                                                            'Accepted answers: :list',
                                                            {
                                                                list: q.acceptedAnswers.join(
                                                                    ', ',
                                                                ),
                                                            },
                                                        )}
                                                    </p>
                                                )}
                                            {q.type === 'essay' &&
                                                answerIds[q.id] && (
                                                    <EssayScore
                                                        answerId={
                                                            answerIds[q.id]
                                                        }
                                                        max={q.points}
                                                        current={
                                                            a?.points ?? null
                                                        }
                                                    />
                                                )}
                                        </div>
                                    )}
                                </li>
                            );
                        })}
                    </ol>
                    <aside className="space-y-4">
                        <form
                            className="space-y-3 rounded-lg border bg-card p-5"
                            onSubmit={(e) => {
                                e.preventDefault();
                                extra.put(
                                    path(
                                        `publications/${quiz.publicationId}/overrides/${student.id}`,
                                    ),
                                    { preserveScroll: true },
                                );
                            }}
                        >
                            <h2 className="font-semibold">
                                {t('Extra for this student')}
                            </h2>
                            <div className="grid gap-2">
                                <Label htmlFor="extra_minutes">
                                    {t('Extra minutes')}
                                </Label>
                                <Input
                                    id="extra_minutes"
                                    type="number"
                                    min="0"
                                    value={extra.data.extra_minutes}
                                    onChange={(e) =>
                                        extra.setData(
                                            'extra_minutes',
                                            Number(e.target.value),
                                        )
                                    }
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="extra_attempts">
                                    {t('Extra attempts')}
                                </Label>
                                <Input
                                    id="extra_attempts"
                                    type="number"
                                    min="0"
                                    value={extra.data.extra_attempts}
                                    onChange={(e) =>
                                        extra.setData(
                                            'extra_attempts',
                                            Number(e.target.value),
                                        )
                                    }
                                />
                            </div>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={extra.processing}
                            >
                                <Save aria-hidden="true" />
                                {t('Save')}
                            </Button>
                        </form>
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

function EssayScore({
    answerId,
    max,
    current,
}: {
    answerId: number;
    max: string;
    current: string | null;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ points: current ?? '' });

    return (
        <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                form.put(path(`quiz-answers/${answerId}`), {
                    preserveScroll: true,
                });
            }}
        >
            <div className="grid gap-1.5">
                <Label htmlFor={`essay-${answerId}`}>
                    {t('Points out of :max', { max: formatPoints(max) })}
                </Label>
                <Input
                    id={`essay-${answerId}`}
                    className="w-28"
                    type="number"
                    min="0"
                    max={max}
                    step="0.5"
                    value={form.data.points}
                    onChange={(e) => form.setData('points', e.target.value)}
                />
                <InputError message={form.errors.points} />
            </div>
            <Button size="sm" type="submit" disabled={form.processing}>
                {t('Save')}
            </Button>
        </form>
    );
}
