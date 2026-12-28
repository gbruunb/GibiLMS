import { Head, Link, router } from '@inertiajs/react';
import {
    Clock,
    FileQuestion,
    Info,
    ListOrdered,
    Lock,
    Play,
    RotateCw,
} from 'lucide-react';
import { DueDate } from '@/components/lms/due-date';
import { SubmissionStatus } from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader } from '@/components/page-header';
import { Alert, AlertDescription } from '@/components/ui/alert';
import type { CommentData } from '@/components/lms/comment';
import { PrivateComments } from '@/components/lms/private-comments';
import { Badge } from '@/components/ui/badge';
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
        hasQuestions: boolean;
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
    privateComments: CommentData[];
};

export default function QuizOverview({
    privateComments,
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
    const graded = state === 'graded' || state === 'excused';
    const canStart =
        !publication.closed && quiz.hasQuestions && left > 0 && !graded;

    return (
        <>
            <Head title={quiz.title} />
            <PageBody>
                <PageHeader
                    title={quiz.title}
                    eyebrow={
                        <>
                            <Badge variant="private" size="sm">
                                <FileQuestion aria-hidden="true" />
                                {t('Quiz')}
                            </Badge>
                            <span className="truncate">{quiz.course}</span>
                        </>
                    }
                    meta={
                        <>
                            <SubmissionStatus state={state} />
                            {publication.dueAt && (
                                <DueDate at={publication.dueAt} />
                            )}
                            {grade !== null && (
                                <Badge variant="success" className="tabular">
                                    {t('Score: :points / :max', {
                                        points: formatPoints(grade),
                                        max: formatPoints(quiz.maxPoints),
                                    })}
                                </Badge>
                            )}
                        </>
                    }
                    back={{
                        href: path(`sections/${quiz.sectionId}`),
                        label: quiz.course,
                    }}
                />

                {/* Start card: the facts that matter before pressing Start, then the button. */}
                <section className="max-w-2xl space-y-5 rounded-xl border bg-card p-6 shadow-sm">
                    <ul className="grid gap-3 sm:grid-cols-2">
                        <li className="flex items-center gap-3 rounded-lg bg-surface p-3">
                            <span className="flex size-9 items-center justify-center rounded-lg bg-card text-primary">
                                <Clock aria-hidden="true" className="size-5" />
                            </span>
                            <span className="text-sm font-medium">
                                {settings.timeLimitMinutes
                                    ? t(':minutes minutes once started', {
                                          minutes: settings.timeLimitMinutes,
                                      })
                                    : t('No time limit')}
                            </span>
                        </li>
                        <li className="flex items-center gap-3 rounded-lg bg-surface p-3">
                            <span className="flex size-9 items-center justify-center rounded-lg bg-card text-primary">
                                <ListOrdered
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </span>
                            <span className="tabular text-sm font-medium">
                                {t(':left of :allowed attempts left', {
                                    left: Math.max(0, left),
                                    allowed: settings.attemptsAllowed,
                                })}
                            </span>
                        </li>
                    </ul>

                    {quiz.instructions && (
                        <p className="whitespace-pre-line">
                            {quiz.instructions}
                        </p>
                    )}

                    <p className="flex gap-2 text-sm text-muted-foreground">
                        <Info
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0"
                        />
                        {t(
                            'Each answer saves as you go. If the connection drops or you close the page, open the quiz again to continue. The timer keeps running on the server.',
                        )}
                    </p>

                    {openAttemptId ? (
                        <Button size="lg" asChild>
                            <Link href={path(`quiz-attempts/${openAttemptId}`)}>
                                <RotateCw aria-hidden="true" />
                                {t('Continue attempt')}
                            </Link>
                        </Button>
                    ) : canStart ? (
                        <Button
                            size="lg"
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
                        <Alert variant="warning">
                            <Lock aria-hidden="true" />
                            <AlertDescription>
                                {publication.closed
                                    ? t('This quiz is closed.')
                                    : !quiz.hasQuestions
                                      ? t(
                                            'This quiz has no questions yet. Try again later.',
                                        )
                                      : graded
                                        ? t(
                                              'This quiz is already graded, so it cannot be taken again.',
                                          )
                                        : t('No attempts left.')}
                            </AlertDescription>
                        </Alert>
                    )}
                </section>

                {attempts.length > 0 && (
                    <section className="max-w-2xl space-y-2">
                        <h2 className="font-semibold">{t('Your attempts')}</h2>
                        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                            {attempts.map((a) => (
                                <li
                                    key={a.id}
                                    className="flex items-center justify-between px-4 py-3 text-sm"
                                >
                                    <Badge variant="neutral">
                                        {t('Attempt :n', { n: a.number })}
                                    </Badge>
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

                <div className="max-w-3xl">
                    <PrivateComments
                        publicationId={publication.id}
                        privateComments={privateComments}
                    />
                </div>
            </PageBody>
        </>
    );
}
