import { Head, router } from '@inertiajs/react';
import {
    CircleCheck,
    CircleDashed,
    Clock,
    CloudOff,
    LoaderCircle,
    Send,
} from 'lucide-react';
import { useEffect, useState } from 'react';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { createAutosaver } from '@/lib/autosave';
import type { SaveState } from '@/lib/autosave';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { cn } from '@/lib/utils';

type Question = {
    id: number;
    type:
        | 'single_choice'
        | 'multiple_choice'
        | 'true_false'
        | 'short_text'
        | 'essay';
    prompt: string;
    points: string;
    imageUrl: string | null;
    options: { id: number; label: string }[];
};
type Props = {
    attempt: {
        id: number;
        number: number;
        expiresAt: string | null;
        serverNow: string;
    };
    quiz: { title: string; course: string; publicationId: number };
    questions: Question[];
    answers: Record<number, { answer: unknown; savedAt: string }>;
};
/**
 * Taking a quiz: time left from the server, which questions are unanswered and
 * whether each answer is saved (QUIZ-3, QUIZ-4). Answers save as they change.
 */
export default function TakeQuiz({
    attempt,
    quiz,
    questions,
    answers: initial,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [values, setValues] = useState<Record<number, unknown>>(() =>
        Object.fromEntries(
            Object.entries(initial).map(([k, v]) => [k, v.answer]),
        ),
    );
    const [states, setStates] = useState<Record<number, SaveState>>(() =>
        Object.fromEntries(Object.keys(initial).map((k) => [k, 'saved'])),
    );
    const [confirm, setConfirm] = useState(false);
    // Offset between this device's clock and the server's, so a wrong clock cannot add time.
    // Computed once: recomputing on render would cancel the clock out.
    const [skew] = useState(
        () => new Date(attempt.serverNow).getTime() - Date.now(),
    );
    const remaining = useRemaining(attempt.expiresAt, skew);

    const [saver] = useState(() =>
        createAutosaver({
            url: path(`quiz-attempts/${attempt.id}/answers`),
            onState: (id, state) => setStates((s) => ({ ...s, [id]: state })),
            // Time is up on the server: hand in what was saved.
            onRefused: () => router.visit(path(`quiz-attempts/${attempt.id}`)),
        }),
    );

    useEffect(() => saver.listen(), [saver]);

    const change = (questionId: number, answer: unknown, debounce = false) => {
        setValues((v) => ({ ...v, [questionId]: answer }));
        saver.change(questionId, answer, debounce ? 800 : 0);
    };

    useEffect(() => {
        if (remaining !== null && remaining <= 0) {
            router.visit(path(`quiz-attempts/${attempt.id}`));
        }
    }, [remaining, attempt.id, path]);

    const answered = (q: Question) => {
        const v = values[q.id];

        return Array.isArray(v)
            ? v.length > 0
            : typeof v === 'number' ||
                  (typeof v === 'string' && v.trim() !== '');
    };
    const unanswered = questions.filter((q) => !answered(q));
    const pending = Object.values(states).some((s) => s !== 'saved');

    return (
        <>
            <Head title={quiz.title} />
            {/* Always in view: time left, progress and a jump list of questions (QUIZ-3, QUIZ-4). */}
            <div className="sticky top-16 z-10 border-b bg-background/90 backdrop-blur-md">
                <div className="mx-auto max-w-3xl space-y-3 px-4 py-3 sm:px-6">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">
                                {quiz.title}
                            </p>
                            <p className="flex items-center gap-2 truncate text-sm text-muted-foreground">
                                <span className="truncate">{quiz.course}</span>
                                <Badge variant="neutral" size="sm">
                                    {t('Attempt :n', { n: attempt.number })}
                                </Badge>
                            </p>
                        </div>
                        {remaining !== null && (
                            <p
                                role="timer"
                                aria-live="off"
                                className={cn(
                                    'tabular inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-lg font-semibold',
                                    remaining < 60_000
                                        ? 'bg-status-missing-soft text-status-missing'
                                        : remaining < 5 * 60_000
                                          ? 'bg-status-returned-soft text-status-returned'
                                          : 'bg-secondary text-foreground',
                                )}
                            >
                                <Clock aria-hidden="true" className="size-4" />
                                {formatRemaining(remaining)}
                            </p>
                        )}
                        <Button
                            onClick={() => setConfirm(true)}
                            disabled={pending}
                            className="hidden sm:inline-flex"
                        >
                            <Send aria-hidden="true" />
                            {t('Submit quiz')}
                        </Button>
                    </div>
                    <div className="flex items-center gap-3">
                        <Progress
                            value={
                                questions.length
                                    ? ((questions.length - unanswered.length) /
                                          questions.length) *
                                      100
                                    : 0
                            }
                            className="h-1.5 flex-1"
                            aria-hidden="true"
                        />
                        <span className="tabular shrink-0 text-xs font-semibold text-muted-foreground">
                            {t(':done of :total answered', {
                                done: questions.length - unanswered.length,
                                total: questions.length,
                            })}
                        </span>
                    </div>
                    <nav
                        aria-label={t('Questions')}
                        className="flex flex-wrap gap-1.5"
                    >
                        {questions.map((q, index) => (
                            <a
                                key={q.id}
                                href={`#q-${q.id}`}
                                aria-label={t('Question :n', { n: index + 1 })}
                                className={cn(
                                    'tabular flex size-8 items-center justify-center rounded-md border text-xs font-semibold transition-colors active:scale-95',
                                    answered(q)
                                        ? 'border-primary/30 bg-primary-soft text-primary-soft-foreground'
                                        : 'bg-card text-muted-foreground hover:border-primary/40',
                                    states[q.id] === 'error' &&
                                        'border-destructive bg-destructive-soft text-destructive-foreground',
                                )}
                            >
                                {index + 1}
                            </a>
                        ))}
                    </nav>
                </div>
            </div>

            <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
                <ol className="space-y-6">
                    {questions.map((q, index) => (
                        <li
                            key={q.id}
                            id={`q-${q.id}`}
                            className="scroll-mt-52 rounded-xl border bg-card p-5 shadow-xs"
                        >
                            <div className="flex items-start justify-between gap-4">
                                <h2 className="flex items-start gap-3 font-semibold">
                                    <span className="tabular flex size-7 shrink-0 items-center justify-center rounded-md bg-primary-soft text-sm text-primary-soft-foreground">
                                        {index + 1}
                                    </span>
                                    <span className="pt-0.5 whitespace-pre-line">
                                        {q.prompt}
                                    </span>
                                </h2>
                                <Badge
                                    variant="outline"
                                    className="tabular shrink-0"
                                >
                                    {t(':points pts', {
                                        points: formatPoints(q.points),
                                    })}
                                </Badge>
                            </div>
                            {q.imageUrl && (
                                <img
                                    src={q.imageUrl}
                                    alt=""
                                    className="mt-3 max-h-80 rounded-md border"
                                />
                            )}
                            <div className="mt-4">
                                <QuestionInput
                                    question={q}
                                    value={values[q.id]}
                                    onChange={change}
                                />
                            </div>
                            <SaveStatus
                                state={states[q.id]}
                                answered={answered(q)}
                            />
                        </li>
                    ))}
                </ol>

                <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4 shadow-xs">
                    <Button
                        size="lg"
                        onClick={() => setConfirm(true)}
                        disabled={pending}
                    >
                        <Send aria-hidden="true" />
                        {t('Submit quiz')}
                    </Button>
                    {pending && (
                        <span className="text-sm text-muted-foreground">
                            {t('Waiting for answers to save')}
                        </span>
                    )}
                </div>
            </main>

            <AlertDialog open={confirm} onOpenChange={setConfirm}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {t('Submit the quiz?')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {unanswered.length > 0
                                ? t(
                                      ':count questions are unanswered. You cannot change answers after submitting.',
                                      { count: unanswered.length },
                                  )
                                : t(
                                      'You cannot change answers after submitting.',
                                  )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    {unanswered.length > 0 && (
                        <ul className="flex flex-wrap gap-2 text-sm">
                            {unanswered.map((q) => (
                                <li key={q.id}>
                                    <a
                                        href={`#q-${q.id}`}
                                        onClick={() => setConfirm(false)}
                                        className="inline-flex rounded-md bg-status-returned-soft px-2 py-1 font-semibold text-status-returned hover:brightness-95"
                                    >
                                        {t('Question :n', {
                                            n: questions.indexOf(q) + 1,
                                        })}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('Keep working')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() =>
                                router.post(
                                    path(`quiz-attempts/${attempt.id}/submit`),
                                )
                            }
                        >
                            {t('Submit')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

function QuestionInput({
    question: q,
    value,
    onChange,
}: {
    question: Question;
    value: unknown;
    onChange: (id: number, v: unknown, debounce?: boolean) => void;
}) {
    const t = useT();

    if (q.type === 'single_choice' || q.type === 'true_false') {
        return (
            <RadioGroup
                value={typeof value === 'number' ? String(value) : ''}
                onValueChange={(v) => onChange(q.id, Number(v))}
                aria-label={q.prompt}
            >
                {q.options.map((o) => (
                    <div key={o.id} className="flex items-center gap-3">
                        <RadioGroupItem value={String(o.id)} id={`o-${o.id}`} />
                        <Label htmlFor={`o-${o.id}`} className="font-normal">
                            {o.label}
                        </Label>
                    </div>
                ))}
            </RadioGroup>
        );
    }

    if (q.type === 'multiple_choice') {
        const chosen = Array.isArray(value) ? (value as number[]) : [];

        return (
            <fieldset className="space-y-2">
                <legend className="mb-2 text-sm text-muted-foreground">
                    {t('Choose all that apply')}
                </legend>
                {q.options.map((o) => (
                    <label key={o.id} className="flex items-center gap-3">
                        <Checkbox
                            checked={chosen.includes(o.id)}
                            onCheckedChange={(c) =>
                                onChange(
                                    q.id,
                                    c
                                        ? [...chosen, o.id]
                                        : chosen.filter((id) => id !== o.id),
                                )
                            }
                        />
                        {o.label}
                    </label>
                ))}
            </fieldset>
        );
    }

    if (q.type === 'short_text') {
        return (
            <Input
                aria-label={t('Your answer')}
                value={typeof value === 'string' ? value : ''}
                onChange={(e) => onChange(q.id, e.target.value, true)}
            />
        );
    }

    return (
        <Textarea
            aria-label={t('Your answer')}
            rows={6}
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => onChange(q.id, e.target.value, true)}
        />
    );
}

function SaveStatus({
    state,
    answered,
}: {
    state?: SaveState;
    answered: boolean;
}) {
    const t = useT();

    if (!answered && !state) {
        return (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CircleDashed aria-hidden="true" className="size-4" />
                {t('Not answered')}
            </p>
        );
    }

    const look = {
        saved: {
            icon: CircleCheck,
            text: t('Saved'),
            className: 'text-status-graded',
        },
        saving: {
            icon: LoaderCircle,
            text: t('Saving'),
            className: 'text-muted-foreground [&_svg]:animate-spin',
        },
        unsaved: {
            icon: CircleDashed,
            text: t('Not saved yet'),
            className: 'text-muted-foreground',
        },
        error: {
            icon: CloudOff,
            text: t(
                'Not saved yet. Trying again by itself; check your connection.',
            ),
            className: 'text-status-missing',
        },
    }[state ?? 'saved'];
    const Icon = look.icon;

    return (
        <p
            aria-live="polite"
            className={cn(
                'mt-3 inline-flex items-center gap-1.5 text-sm',
                look.className,
            )}
        >
            <Icon aria-hidden="true" className="size-4" />
            {look.text}
        </p>
    );
}

function useRemaining(expiresAt: string | null, skew: number): number | null {
    const [now, setNow] = useState(() => Date.now() + skew);

    useEffect(() => {
        if (!expiresAt) return;
        const id = window.setInterval(() => setNow(Date.now() + skew), 1000);

        return () => window.clearInterval(id);
    }, [expiresAt, skew]);

    return expiresAt ? Math.max(0, new Date(expiresAt).getTime() - now) : null;
}

function formatRemaining(ms: number): string {
    const total = Math.ceil(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
