import { Head, router } from '@inertiajs/react';
import {
    CircleCheck,
    CircleDashed,
    Clock,
    CloudOff,
    LoaderCircle,
    Send,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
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
type SaveState = 'saved' | 'saving' | 'error' | 'unsaved';

function csrf(): string {
    const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return m ? decodeURIComponent(m[1]) : '';
}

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
    const timers = useRef<Record<number, number>>({});
    // Offset between this device's clock and the server's, so a wrong clock cannot add time.
    // Computed once: recomputing on render would cancel the clock out.
    const [skew] = useState(
        () => new Date(attempt.serverNow).getTime() - Date.now(),
    );
    const remaining = useRemaining(attempt.expiresAt, skew);

    const save = async (questionId: number, answer: unknown) => {
        setStates((s) => ({ ...s, [questionId]: 'saving' }));

        try {
            const response = await fetch(
                path(`quiz-attempts/${attempt.id}/answers`),
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-XSRF-TOKEN': csrf(),
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: JSON.stringify({ question_id: questionId, answer }),
                },
            );

            if (response.status === 422) {
                // Time is up on the server: hand in what was saved.
                router.visit(path(`quiz-attempts/${attempt.id}`));

                return;
            }

            setStates((s) => ({
                ...s,
                [questionId]: response.ok ? 'saved' : 'error',
            }));
        } catch {
            setStates((s) => ({ ...s, [questionId]: 'error' }));
        }
    };

    const change = (questionId: number, answer: unknown, debounce = false) => {
        setValues((v) => ({ ...v, [questionId]: answer }));
        setStates((s) => ({ ...s, [questionId]: 'unsaved' }));
        window.clearTimeout(timers.current[questionId]);

        if (debounce) {
            timers.current[questionId] = window.setTimeout(
                () => void save(questionId, answer),
                800,
            );
        } else {
            void save(questionId, answer);
        }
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
            <div className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
                <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
                    <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{quiz.title}</p>
                        <p className="truncate text-sm text-muted-foreground">
                            {quiz.course} ·{' '}
                            {t('Attempt :n', { n: attempt.number })}
                        </p>
                    </div>
                    {remaining !== null && (
                        <p
                            role="timer"
                            aria-live="off"
                            className={cn(
                                'tabular inline-flex items-center gap-1.5 font-semibold',
                                remaining < 60_000 && 'text-status-missing',
                            )}
                        >
                            <Clock aria-hidden="true" className="size-4" />
                            {formatRemaining(remaining)}
                        </p>
                    )}
                    <p className="tabular text-sm text-muted-foreground">
                        {t(':done of :total answered', {
                            done: questions.length - unanswered.length,
                            total: questions.length,
                        })}
                    </p>
                </div>
            </div>

            <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6">
                <ol className="space-y-6">
                    {questions.map((q, index) => (
                        <li
                            key={q.id}
                            id={`q-${q.id}`}
                            className="scroll-mt-24 rounded-lg border bg-card p-5"
                        >
                            <div className="flex items-start justify-between gap-4">
                                <h2 className="font-medium">
                                    <span className="tabular mr-2 text-muted-foreground">
                                        {index + 1}.
                                    </span>
                                    <span className="whitespace-pre-line">
                                        {q.prompt}
                                    </span>
                                </h2>
                                <span className="tabular shrink-0 text-sm text-muted-foreground">
                                    {t(':points pts', {
                                        points: formatPoints(q.points),
                                    })}
                                </span>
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

                <div className="flex flex-wrap items-center gap-4 border-t pt-6">
                    <Button onClick={() => setConfirm(true)} disabled={pending}>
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
                                        className="text-primary underline"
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
                'Not saved. Check your connection; it will retry when you change the answer.',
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
