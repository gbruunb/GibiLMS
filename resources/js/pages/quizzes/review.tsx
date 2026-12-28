import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Check, X } from 'lucide-react';
import { ChoiceMark } from '@/components/lms/choice-mark';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { cn } from '@/lib/utils';

type Question = {
    id: number;
    type: string;
    prompt: string;
    points: string;
    options: { id: number; label: string; isCorrect?: boolean }[];
    acceptedAnswers?: string[];
};
type Props = {
    attempt: { id: number; number: number; submittedAt: string | null };
    quiz: { title: string; maxPoints: string | null; publicationId: number };
    revealed: boolean;
    released: boolean;
    questions: Question[];
    answers: Record<
        number,
        { answer: unknown; points: string | null; needsReview: boolean }
    >;
    total: string | null;
};

/** After submitting: your answers; the key and points appear when the instructor allows (QUIZ-7). */
export default function QuizReview({
    attempt,
    quiz,
    revealed,
    released,
    questions,
    answers,
    total,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();

    return (
        <>
            <Head title={quiz.title} />
            <PageBody>
                <PageHeader
                    title={quiz.title}
                    eyebrow={
                        <>
                            <Badge variant="neutral" size="sm">
                                {t('Attempt :n', { n: attempt.number })}
                            </Badge>
                            {attempt.submittedAt && (
                                <span className="tabular">
                                    {formatDateTime(attempt.submittedAt)}
                                </span>
                            )}
                        </>
                    }
                    back={{
                        href: path(`publications/${quiz.publicationId}/quiz`),
                        label: t('Quiz overview'),
                    }}
                />
                <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
                    {released && total !== null
                        ? t('Score: :points / :max', {
                              points: formatPoints(total),
                              max: formatPoints(quiz.maxPoints),
                          })
                        : t(
                              'Your quiz is submitted. Your score appears here when the instructor releases grades.',
                          )}
                    {!revealed && ` ${t('The answer key is not shown yet.')}`}
                </p>
                <ol className="space-y-4">
                    {questions.map((q, i) => {
                        const a = answers[q.id];
                        const chosen = Array.isArray(a?.answer)
                            ? (a.answer as number[])
                            : [a?.answer];

                        return (
                            <li
                                key={q.id}
                                className="rounded-xl border bg-card p-5 shadow-xs"
                            >
                                <div className="flex justify-between gap-4">
                                    <p className="font-medium">
                                        <span className="tabular mr-2 text-muted-foreground">
                                            {i + 1}.
                                        </span>
                                        {q.prompt}
                                    </p>
                                    {released && (
                                        <span className="tabular shrink-0 text-sm">
                                            {a?.needsReview
                                                ? t('Waiting for grading')
                                                : `${formatPoints(a?.points)} / ${formatPoints(q.points)}`}
                                        </span>
                                    )}
                                </div>
                                {q.options.length > 0 ? (
                                    <ul className="mt-3 space-y-1.5 text-sm">
                                        {q.options.map((o) => (
                                            <li
                                                key={o.id}
                                                className={cn(
                                                    'flex items-center gap-2',
                                                    chosen.includes(o.id) &&
                                                        'font-medium',
                                                )}
                                            >
                                                <ChoiceMark
                                                    multiple={
                                                        q.type ===
                                                        'multiple_choice'
                                                    }
                                                    selected={chosen.includes(
                                                        o.id,
                                                    )}
                                                />
                                                {o.label}
                                                {revealed && o.isCorrect ? (
                                                    <Check
                                                        aria-label={t(
                                                            'Correct answer',
                                                        )}
                                                        className="size-4 shrink-0 text-status-graded"
                                                    />
                                                ) : (
                                                    revealed &&
                                                    chosen.includes(o.id) && (
                                                        <X
                                                            aria-label={t(
                                                                'Incorrect',
                                                            )}
                                                            className="size-4 shrink-0 text-status-missing"
                                                        />
                                                    )
                                                )}
                                                {chosen.includes(o.id) && (
                                                    <span className="text-muted-foreground">
                                                        ({t('your answer')})
                                                    </span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <div className="mt-3 space-y-1 text-sm">
                                        <p className="rounded-md bg-muted p-3 whitespace-pre-line">
                                            {typeof a?.answer === 'string' &&
                                            a.answer
                                                ? a.answer
                                                : t('No answer')}
                                        </p>
                                        {revealed &&
                                            q.acceptedAnswers &&
                                            q.acceptedAnswers.length > 0 && (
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
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ol>
                <Button variant="outline" asChild>
                    <Link
                        href={path(`publications/${quiz.publicationId}/quiz`)}
                    >
                        <ArrowLeft aria-hidden="true" />
                        {t('Quiz overview')}
                    </Link>
                </Button>
            </PageBody>
        </>
    );
}
