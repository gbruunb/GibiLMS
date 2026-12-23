import { Head, Link, router } from '@inertiajs/react';
import { Clock, ListOrdered, Play, RotateCw } from 'lucide-react';
import { DueDate } from '@/components/lms/due-date';
import { SubmissionStatus } from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/datetime';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

type Props = {
    quiz: {
        title: string;
        instructions: string | null;
        maxPoints: string | null;
        course: string;
        sectionId: number;
    };
    publication: {
        id: number;
        dueAt: string | null;
        closesAt: string | null;
        closed: boolean;
    };
    settings: { timeLimitMinutes: number | null; attemptsAllowed: number };
    state: SubmissionState;
    grade: string | null;
    attempts: {
        id: number;
        number: number;
        startedAt: string;
        submittedAt: string | null;
    }[];
    openAttemptId: number | null;
};

export default function QuizOverview({
    quiz,
    publication,
    settings,
    state,
    grade,
    attempts,
    openAttemptId,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const left = settings.attemptsAllowed - attempts.length;
    const canStart =
        !publication.closed &&
        left > 0 &&
        state !== 'graded' &&
        state !== 'excused';

    return (
        <>
            <Head title={quiz.title} />
            <PageBody>
                <PageHeader
                    title={quiz.title}
                    description={quiz.course}
                    back={{
                        href: path(`sections/${quiz.sectionId}`),
                        label: quiz.course,
                    }}
                />

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                    <SubmissionStatus state={state} />
                    {publication.dueAt && <DueDate at={publication.dueAt} />}
                    {grade !== null && (
                        <span className="tabular text-sm font-medium">
                            {t('Score: :points / :max', {
                                points: formatPoints(grade),
                                max: formatPoints(quiz.maxPoints),
                            })}
                        </span>
                    )}
                </div>

                <ul className="grid max-w-xl gap-3 sm:grid-cols-2">
                    <li className="flex items-center gap-3 rounded-lg border bg-card p-4">
                        <Clock
                            aria-hidden="true"
                            className="size-5 text-muted-foreground"
                        />
                        <span>
                            {settings.timeLimitMinutes
                                ? t(':minutes minutes once started', {
                                      minutes: settings.timeLimitMinutes,
                                  })
                                : t('No time limit')}
                        </span>
                    </li>
                    <li className="flex items-center gap-3 rounded-lg border bg-card p-4">
                        <ListOrdered
                            aria-hidden="true"
                            className="size-5 text-muted-foreground"
                        />
                        <span className="tabular">
                            {t(':left of :allowed attempts left', {
                                left: Math.max(0, left),
                                allowed: settings.attemptsAllowed,
                            })}
                        </span>
                    </li>
                </ul>

                {quiz.instructions && (
                    <p className="max-w-prose whitespace-pre-line">
                        {quiz.instructions}
                    </p>
                )}

                <p className="max-w-prose text-sm text-muted-foreground">
                    {t(
                        'Each answer saves as you go. If the connection drops or you close the page, open the quiz again to continue. The timer keeps running on the server.',
                    )}
                </p>

                <div className="flex flex-wrap gap-3">
                    {openAttemptId ? (
                        <Button asChild>
                            <Link href={path(`quiz-attempts/${openAttemptId}`)}>
                                <RotateCw aria-hidden="true" />
                                {t('Continue attempt')}
                            </Link>
                        </Button>
                    ) : canStart ? (
                        <Button
                            onClick={() =>
                                router.post(
                                    path(
                                        `publications/${publication.id}/quiz/start`,
                                    ),
                                )
                            }
                        >
                            <Play aria-hidden="true" />
                            {attempts.length
                                ? t('Start another attempt')
                                : t('Start quiz')}
                        </Button>
                    ) : (
                        <p className="rounded-lg bg-muted p-4 text-sm">
                            {publication.closed
                                ? t('This quiz is closed.')
                                : t('No attempts left.')}
                        </p>
                    )}
                </div>

                {attempts.length > 0 && (
                    <section className="space-y-2">
                        <h2 className="font-semibold">{t('Your attempts')}</h2>
                        <ul className="divide-y rounded-lg border bg-card">
                            {attempts.map((a) => (
                                <li
                                    key={a.id}
                                    className="flex items-center justify-between px-4 py-3 text-sm"
                                >
                                    <span>
                                        {t('Attempt :n', { n: a.number })}
                                    </span>
                                    {a.submittedAt ? (
                                        <Link
                                            href={path(
                                                `quiz-attempts/${a.id}/review`,
                                            )}
                                            className="tabular text-primary hover:underline"
                                        >
                                            {formatDateTime(a.submittedAt)}
                                        </Link>
                                    ) : (
                                        <span className="text-muted-foreground">
                                            {t('In progress')}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </PageBody>
        </>
    );
}
