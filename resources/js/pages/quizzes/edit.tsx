import { Head, router, useForm } from '@inertiajs/react';
import {
    Check,
    Eye,
    KeyRound,
    Pencil,
    Plus,
    RefreshCcw,
    Save,
    Trash2,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { ModuleAndCategory } from '@/components/lms/module-category-fields';
import {
    initialTargets,
    PublicationTargets,
    serializeTargets,
} from '@/components/lms/publication-targets';
import type { SectionTarget } from '@/components/lms/publication-targets';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChoiceMark } from '@/components/lms/choice-mark';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Field } from '@/components/ui-kit/field';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { formatPoints } from '@/lib/format';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';
import { notifyFirstError } from '@/lib/notify';
import { useInstitutionPath } from '@/lib/institution';

type QuestionType =
    | 'single_choice'
    | 'multiple_choice'
    | 'true_false'
    | 'short_text'
    | 'essay';
type Question = {
    id: number;
    type: QuestionType;
    prompt: string;
    points: string;
    version: number;
    options: { id: number; label: string; isCorrect?: boolean }[];
    acceptedAnswers: string[] | null;
};
type Props = {
    course: { id: number; code: string; title: string };
    quiz: {
        id: number;
        title: string;
        instructions: string | null;
        maxPoints: string | null;
        moduleId: number | null;
        categoryId: number | null;
        started: boolean;
    } | null;
    settings: {
        timeLimitMinutes: number | null;
        maxAttempts: number;
        shuffleQuestions: boolean;
        shuffleOptions: boolean;
        revealMode: 'after_submit' | 'after_close' | 'manual';
        revealedAt: string | null;
    };
    questions: Question[];
    sections: SectionTarget[];
    modules: { id: number; title: string }[];
    categories: { id: number; name: string }[];
};

/** Quiz builder: questions, total points and a preview of what students see. */
export default function QuizEdit({
    course,
    quiz,
    settings,
    questions,
    sections,
    modules,
    categories,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [preview, setPreview] = useState(false);
    const form = useForm({
        title: quiz?.title ?? '',
        instructions: quiz?.instructions ?? '',
        module_id: quiz?.moduleId ? String(quiz.moduleId) : 'none',
        category_id: quiz?.categoryId ? String(quiz.categoryId) : 'none',
        time_limit_minutes: settings.timeLimitMinutes
            ? String(settings.timeLimitMinutes)
            : '',
        max_attempts: String(settings.maxAttempts),
        shuffle_questions: settings.shuffleQuestions,
        shuffle_options: settings.shuffleOptions,
        reveal_mode: settings.revealMode,
        targets: initialTargets(sections, quiz === null),
    });
    const errors = form.errors as Record<string, string | undefined>;

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((d) => ({
            ...d,
            module_id: d.module_id === 'none' ? null : Number(d.module_id),
            category_id:
                d.category_id === 'none' ? null : Number(d.category_id),
            time_limit_minutes:
                d.time_limit_minutes === ''
                    ? null
                    : Number(d.time_limit_minutes),
            max_attempts: Number(d.max_attempts),
            targets: serializeTargets(d.targets),
        }));

        if (quiz) {
            form.put(path(`quizzes/${quiz.id}`), {
                preserveScroll: true,
                onError: notifyFirstError,
            });
        } else {
            form.post(path(`courses/${course.id}/quizzes`), {
                onError: notifyFirstError,
            });
        }
    };

    const revealLabels = {
        after_submit: t('Right after each student submits'),
        after_close: t('After the quiz closes'),
        manual: t('Only when I reveal it'),
    };

    return (
        <>
            <Head title={quiz ? t('Edit quiz') : t('New quiz')} />
            <PageBody>
                <PageHeader
                    title={quiz ? quiz.title : t('New quiz')}
                    eyebrow={
                        <>
                            <Badge className="tabular">{course.code}</Badge>
                            <span className="truncate">{course.title}</span>
                        </>
                    }
                    meta={
                        quiz && (
                            <Badge variant="outline" className="tabular">
                                {t('Total :points points', {
                                    points: formatPoints(quiz.maxPoints),
                                })}
                            </Badge>
                        )
                    }
                    back={{
                        href: path(`courses/${course.id}`),
                        label: course.title,
                    }}
                    actions={
                        quiz && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() => setPreview((p) => !p)}
                                >
                                    <Eye aria-hidden="true" />
                                    {preview
                                        ? t('Back to editing')
                                        : t('Preview as a student')}
                                </Button>
                                {settings.revealMode !== 'after_submit' &&
                                    !settings.revealedAt && (
                                        <Button
                                            variant="outline"
                                            onClick={async () =>
                                                (await ask({
                                                    message: t(
                                                        'Show the answer key to students who have submitted?',
                                                    ),
                                                    confirmLabel:
                                                        t('Reveal answers'),
                                                })) &&
                                                router.post(
                                                    path(
                                                        `quizzes/${quiz.id}/reveal`,
                                                    ),
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            <KeyRound aria-hidden="true" />
                                            {t('Reveal answers')}
                                        </Button>
                                    )}
                                {quiz.started && (
                                    <Button
                                        variant="outline"
                                        onClick={async () =>
                                            (await ask({
                                                message: t(
                                                    'Re-mark every submitted attempt against the current questions? Earlier scores are kept in the history.',
                                                ),
                                                confirmLabel: t('Regrade'),
                                            })) &&
                                            router.post(
                                                path(
                                                    `quizzes/${quiz.id}/regrade`,
                                                ),
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        <RefreshCcw aria-hidden="true" />
                                        {t('Regrade')}
                                    </Button>
                                )}
                            </>
                        )
                    }
                />

                {quiz?.started && (
                    // QUIZ-10: warn before editing a quiz people have started.
                    <div
                        role="note"
                        className="flex gap-3 rounded-lg bg-status-returned-soft p-4 text-sm"
                    >
                        <TriangleAlert
                            aria-hidden="true"
                            className="size-5 shrink-0 text-status-returned"
                        />
                        <p>
                            {t(
                                'Students have started this quiz. Editing a question saves a new version; attempts already started keep the old one. Use Regrade to mark everyone against the new version.',
                            )}
                        </p>
                    </div>
                )}

                {preview ? (
                    <Preview questions={questions} />
                ) : (
                    <>
                        {quiz && (
                            <QuestionList
                                quizId={quiz.id}
                                questions={questions}
                            />
                        )}

                        <form onSubmit={save} className="space-y-6">
                            <section className="max-w-3xl space-y-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
                                <h2 className="text-lg font-semibold">
                                    {t('Settings')}
                                </h2>
                                <Field
                                    label={t('Title')}
                                    htmlFor="title"
                                    error={form.errors.title}
                                >
                                    <Input
                                        id="title"
                                        value={form.data.title}
                                        onChange={(e) =>
                                            form.setData(
                                                'title',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                </Field>
                                <Field
                                    label={t('Instructions')}
                                    htmlFor="instructions"
                                >
                                    <Textarea
                                        id="instructions"
                                        rows={4}
                                        value={form.data.instructions}
                                        onChange={(e) =>
                                            form.setData(
                                                'instructions',
                                                e.target.value,
                                            )
                                        }
                                    />
                                </Field>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <ModuleAndCategory
                                        form={form}
                                        modules={modules}
                                        categories={categories}
                                    />
                                    <Field
                                        label={t('Time limit (minutes)')}
                                        htmlFor="time"
                                        error={form.errors.time_limit_minutes}
                                    >
                                        <Input
                                            id="time"
                                            type="number"
                                            min="1"
                                            placeholder={t('No limit')}
                                            value={form.data.time_limit_minutes}
                                            onChange={(e) =>
                                                form.setData(
                                                    'time_limit_minutes',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                    <Field
                                        label={t('Attempts allowed')}
                                        htmlFor="attempts"
                                    >
                                        <Input
                                            id="attempts"
                                            type="number"
                                            min="1"
                                            max="20"
                                            value={form.data.max_attempts}
                                            onChange={(e) =>
                                                form.setData(
                                                    'max_attempts',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </Field>
                                </div>
                                <div className="space-y-3">
                                    <label className="flex items-center gap-3">
                                        <Switch
                                            checked={
                                                form.data.shuffle_questions
                                            }
                                            onCheckedChange={(v) =>
                                                form.setData(
                                                    'shuffle_questions',
                                                    v,
                                                )
                                            }
                                        />
                                        {t('Shuffle question order')}
                                    </label>
                                    <label className="flex items-center gap-3">
                                        <Switch
                                            checked={form.data.shuffle_options}
                                            onCheckedChange={(v) =>
                                                form.setData(
                                                    'shuffle_options',
                                                    v,
                                                )
                                            }
                                        />
                                        {t('Shuffle choices')}
                                    </label>
                                </div>
                                <Field
                                    label={t('Show the answer key')}
                                    htmlFor="reveal"
                                >
                                    <Select
                                        value={form.data.reveal_mode}
                                        onValueChange={(v) =>
                                            form.setData(
                                                'reveal_mode',
                                                v as typeof form.data.reveal_mode,
                                            )
                                        }
                                    >
                                        <SelectTrigger id="reveal">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(
                                                Object.keys(
                                                    revealLabels,
                                                ) as (keyof typeof revealLabels)[]
                                            ).map((k) => (
                                                <SelectItem key={k} value={k}>
                                                    {revealLabels[k]}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {form.data.reveal_mode ===
                                        'after_close' && (
                                        <p className="text-sm text-muted-foreground">
                                            {t(
                                                'Uses the closing time of each section. Without one, press Reveal answers yourself.',
                                            )}
                                        </p>
                                    )}
                                    <p className="text-sm text-muted-foreground">
                                        {t(
                                            'Scores reach students when you release grades, like any assignment.',
                                        )}
                                    </p>
                                </Field>
                            </section>

                            <PublicationTargets
                                sections={sections}
                                value={form.data.targets}
                                onChange={(targets) =>
                                    form.setData('targets', targets)
                                }
                                errors={errors}
                                onReverted={(next) => {
                                    const targets = initialTargets(next, false);
                                    form.setDefaults('targets', targets);
                                    form.setData('targets', targets);
                                }}
                            />

                            <Button
                                type="submit"
                                disabled={form.processing || !form.isDirty}
                            >
                                <Save aria-hidden="true" />
                                {quiz
                                    ? t('Save settings')
                                    : t('Create quiz and add questions')}
                            </Button>
                        </form>
                    </>
                )}
            </PageBody>
        </>
    );
}

function QuestionList({
    quizId,
    questions,
}: {
    quizId: number;
    questions: Question[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [editing, setEditing] = useState<Question | 'new' | null>(null);
    const types: Record<QuestionType, string> = {
        single_choice: t('Single choice'),
        multiple_choice: t('Multiple choice'),
        true_false: t('True or false'),
        short_text: t('Short answer'),
        essay: t('Essay'),
    };

    return (
        <section aria-labelledby="questions-title" className="space-y-3">
            <div className="flex items-center justify-between">
                <h2 id="questions-title" className="text-lg font-semibold">
                    {t('Questions')}{' '}
                    <span className="tabular text-muted-foreground">
                        {questions.length}
                    </span>
                </h2>
                <Button size="sm" onClick={() => setEditing('new')}>
                    <Plus aria-hidden="true" />
                    {t('Add question')}
                </Button>
            </div>
            {questions.length === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                    {t('No questions yet. Add the first one.')}
                </p>
            ) : (
                <ol className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                    {questions.map((q, i) => (
                        <li
                            key={q.id}
                            className="flex items-start gap-3 px-4 py-3"
                        >
                            <span className="tabular w-6 text-muted-foreground">
                                {i + 1}.
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="line-clamp-2">{q.prompt}</p>
                                <p className="mt-1 flex flex-wrap gap-2 text-sm text-muted-foreground">
                                    <Badge variant="outline">
                                        {types[q.type]}
                                    </Badge>
                                    <span className="tabular">
                                        {t(':points pts', {
                                            points: formatPoints(q.points),
                                        })}
                                    </span>
                                    {q.version > 1 && (
                                        <span>
                                            {t('Version :n', { n: q.version })}
                                        </span>
                                    )}
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('Edit question :n', { n: i + 1 })}
                                onClick={() => setEditing(q)}
                            >
                                <Pencil aria-hidden="true" className="size-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label={t('Delete question :n', {
                                    n: i + 1,
                                })}
                                onClick={async () =>
                                    (await ask({
                                        message: t('Delete this question?'),
                                        confirmLabel: t('Delete'),
                                        destructive: true,
                                    })) &&
                                    router.delete(
                                        path(
                                            `quizzes/${quizId}/questions/${q.id}`,
                                        ),
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                        </li>
                    ))}
                </ol>
            )}
            {editing !== null && (
                <QuestionDialog
                    quizId={quizId}
                    question={editing === 'new' ? null : editing}
                    types={types}
                    onClose={() => setEditing(null)}
                />
            )}
        </section>
    );
}

function QuestionDialog({
    quizId,
    question,
    types,
    onClose,
}: {
    quizId: number;
    question: Question | null;
    types: Record<QuestionType, string>;
    onClose: () => void;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({
        type: (question?.type ?? 'single_choice') as QuestionType,
        prompt: question?.prompt ?? '',
        points: question?.points ? String(Number(question.points)) : '1',
        options: question?.options.map((o) => ({
            // Same choice in the next version, so a regrade finds the answers.
            id: o.id as number | null,
            label: o.label,
            is_correct: o.isCorrect ?? false,
        })) ?? [
            { id: null, label: '', is_correct: true },
            { id: null, label: '', is_correct: false },
        ],
        accepted_answers: question?.acceptedAnswers?.length
            ? question.acceptedAnswers
            : [''],
    });
    const errors = form.errors as Record<string, string | undefined>;
    const hasChoices =
        form.data.type === 'single_choice' ||
        form.data.type === 'multiple_choice';

    const submit = () => {
        form.transform((d) => ({
            ...d,
            options:
                d.type === 'true_false'
                    ? [
                          {
                              label: 'True',
                              is_correct: d.options[0]?.is_correct ?? true,
                          },
                      ]
                    : hasChoices
                      ? d.options
                      : [],
            accepted_answers: d.type === 'short_text' ? d.accepted_answers : [],
        }));
        const options = { preserveScroll: true, onSuccess: onClose };

        if (question) {
            form.put(
                path(`quizzes/${quizId}/questions/${question.id}`),
                options,
            );
        } else {
            form.post(path(`quizzes/${quizId}/questions`), options);
        }
    };

    const setOption = (
        i: number,
        patch: Partial<{ label: string; is_correct: boolean }>,
    ) =>
        form.setData(
            'options',
            form.data.options.map((o, j) => {
                if (j === i) return { ...o, ...patch };
                // Single choice: picking one clears the others.
                return form.data.type === 'single_choice' && patch.is_correct
                    ? { ...o, is_correct: false }
                    : o;
            }),
        );

    return (
        <Dialog open onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {question ? t('Edit question') : t('Add question')}
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                        <Field label={t('Type')} htmlFor="q-type">
                            <Select
                                value={form.data.type}
                                onValueChange={(v) =>
                                    form.setData('type', v as QuestionType)
                                }
                            >
                                <SelectTrigger id="q-type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {(Object.keys(types) as QuestionType[]).map(
                                        (k) => (
                                            <SelectItem key={k} value={k}>
                                                {types[k]}
                                            </SelectItem>
                                        ),
                                    )}
                                </SelectContent>
                            </Select>
                        </Field>
                        <Field label={t('Points')} htmlFor="q-points">
                            <Input
                                id="q-points"
                                type="number"
                                min="0"
                                step="0.5"
                                value={form.data.points}
                                onChange={(e) =>
                                    form.setData('points', e.target.value)
                                }
                            />
                        </Field>
                    </div>
                    <Field
                        label={t('Question')}
                        htmlFor="q-prompt"
                        error={form.errors.prompt}
                    >
                        <Textarea
                            id="q-prompt"
                            rows={3}
                            value={form.data.prompt}
                            onChange={(e) =>
                                form.setData('prompt', e.target.value)
                            }
                        />
                    </Field>

                    {hasChoices && (
                        <fieldset className="space-y-2">
                            <legend className="mb-1 text-sm font-medium">
                                {form.data.type === 'single_choice'
                                    ? t('Choices (mark the one correct answer)')
                                    : t('Choices (mark every correct answer)')}
                            </legend>
                            <ChoiceGroup
                                single={form.data.type === 'single_choice'}
                                value={form.data.options.findIndex(
                                    (o) => o.is_correct,
                                )}
                                onPick={(i) =>
                                    setOption(i, { is_correct: true })
                                }
                            >
                                {form.data.options.map((o, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center gap-2"
                                    >
                                        {form.data.type === 'single_choice' ? (
                                            <RadioGroupItem
                                                value={String(i)}
                                                aria-label={t('Correct')}
                                            />
                                        ) : (
                                            <Checkbox
                                                aria-label={t('Correct')}
                                                checked={o.is_correct}
                                                onCheckedChange={(v) =>
                                                    setOption(i, {
                                                        is_correct: v === true,
                                                    })
                                                }
                                            />
                                        )}
                                        <Input
                                            aria-label={t('Choice :n', {
                                                n: i + 1,
                                            })}
                                            value={o.label}
                                            onChange={(e) =>
                                                setOption(i, {
                                                    label: e.target.value,
                                                })
                                            }
                                        />
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            aria-label={t('Remove choice')}
                                            onClick={() =>
                                                form.setData(
                                                    'options',
                                                    form.data.options.filter(
                                                        (_, j) => j !== i,
                                                    ),
                                                )
                                            }
                                        >
                                            <Trash2
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </Button>
                                    </div>
                                ))}
                            </ChoiceGroup>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    form.setData('options', [
                                        ...form.data.options,
                                        {
                                            id: null,
                                            label: '',
                                            is_correct: false,
                                        },
                                    ])
                                }
                            >
                                <Plus aria-hidden="true" />
                                {t('Add choice')}
                            </Button>
                        </fieldset>
                    )}

                    {form.data.type === 'true_false' && (
                        <fieldset className="space-y-2">
                            <legend className="mb-1 text-sm font-medium">
                                {t('Correct answer')}
                            </legend>
                            <RadioGroup
                                value={String(
                                    form.data.options[0]?.is_correct ?? true,
                                )}
                                onValueChange={(v) =>
                                    form.setData('options', [
                                        {
                                            id: null,
                                            label: 'True',
                                            is_correct: v === 'true',
                                        },
                                    ])
                                }
                                aria-label={t('Correct answer')}
                            >
                                {[true, false].map((value) => (
                                    <div
                                        key={String(value)}
                                        className="flex items-center gap-2"
                                    >
                                        <RadioGroupItem
                                            value={String(value)}
                                            id={`tf-${String(value)}`}
                                        />
                                        <Label
                                            htmlFor={`tf-${String(value)}`}
                                            className="font-normal"
                                        >
                                            {value ? t('True') : t('False')}
                                        </Label>
                                    </div>
                                ))}
                            </RadioGroup>
                        </fieldset>
                    )}

                    {form.data.type === 'short_text' && (
                        <fieldset className="space-y-2">
                            <legend className="mb-1 text-sm font-medium">
                                {t(
                                    'Accepted answers (spacing and letter case are ignored)',
                                )}
                            </legend>
                            {form.data.accepted_answers.map((a, i) => (
                                <Input
                                    key={i}
                                    aria-label={t('Accepted answer :n', {
                                        n: i + 1,
                                    })}
                                    value={a}
                                    onChange={(e) =>
                                        form.setData(
                                            'accepted_answers',
                                            form.data.accepted_answers.map(
                                                (x, j) =>
                                                    j === i
                                                        ? e.target.value
                                                        : x,
                                            ),
                                        )
                                    }
                                />
                            ))}
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    form.setData('accepted_answers', [
                                        ...form.data.accepted_answers,
                                        '',
                                    ])
                                }
                            >
                                <Plus aria-hidden="true" />
                                {t('Add accepted answer')}
                            </Button>
                        </fieldset>
                    )}

                    {form.data.type === 'essay' && (
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Essays are graded by hand on the grading page.',
                            )}
                        </p>
                    )}

                    <InputError message={errors.question} />
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        {t('Cancel')}
                    </Button>
                    <Button
                        onClick={submit}
                        disabled={form.processing || !form.isDirty}
                    >
                        <Check aria-hidden="true" />
                        {t('Save question')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** What students will see: no correct-answer marks. */
function Preview({ questions }: { questions: Question[] }) {
    const t = useT();

    return (
        <ol className="max-w-3xl space-y-4">
            {questions.map((q, i) => (
                <li
                    key={q.id}
                    className="rounded-xl border bg-card p-5 shadow-xs"
                >
                    <div className="flex justify-between gap-4">
                        <p className="font-medium">
                            <span className="tabular mr-2 text-muted-foreground">
                                {i + 1}.
                            </span>
                            <span className="whitespace-pre-line">
                                {q.prompt}
                            </span>
                        </p>
                        <span className="tabular shrink-0 text-sm text-muted-foreground">
                            {t(':points pts', {
                                points: formatPoints(q.points),
                            })}
                        </span>
                    </div>
                    {q.options.length > 0 ? (
                        <ul className="mt-3 space-y-2">
                            {q.options.map((o) => (
                                <li
                                    key={o.id}
                                    className="flex items-center gap-2"
                                >
                                    <ChoiceMark
                                        multiple={q.type === 'multiple_choice'}
                                    />
                                    {o.label}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="mt-3 h-10 rounded-md border bg-muted/40" />
                    )}
                </li>
            ))}
        </ol>
    );
}

/** One correct answer: a radio group. Several: plain rows of checkboxes. */
function ChoiceGroup({
    single,
    value,
    onPick,
    children,
}: {
    single: boolean;
    value: number;
    onPick: (index: number) => void;
    children: ReactNode;
}) {
    if (!single) {
        return <div className="space-y-2">{children}</div>;
    }

    return (
        <RadioGroup
            value={value >= 0 ? String(value) : ''}
            onValueChange={(v) => onPick(Number(v))}
            className="gap-2"
        >
            {children}
        </RadioGroup>
    );
}
