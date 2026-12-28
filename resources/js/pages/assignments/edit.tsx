import { Head, useForm } from '@inertiajs/react';
import { LoaderCircle, Plus, Save, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { FileUploader } from '@/components/lms/file-uploader';
import type { UploadPending } from '@/components/lms/file-uploader';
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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/ui-kit/field';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';
import { notifyFirstError } from '@/lib/notify';
import { useInstitutionPath } from '@/lib/institution';
import type { UploadedFile } from '@/lib/upload';

type Props = {
    course: { id: number; code: string; title: string };
    assignment: {
        id: number;
        title: string;
        instructions: string | null;
        maxPoints: string | null;
        moduleId: number | null;
        categoryId: number | null;
        materials: UploadedFile[];
    } | null;
    affected: { section: string; status: string; submitted: number }[];
    sections: SectionTarget[];
    modules: { id: number; title: string }[];
    categories: { id: number; name: string }[];
    rubric: { id: number; title: string; points: string }[];
};

/**
 * Assignment editor: content plus the sections it goes to, each with its own
 * dates (CNT-2). Editing shows which sections are affected first (CNT-3).
 */
export default function AssignmentEdit({
    course,
    assignment,
    affected,
    sections,
    modules,
    categories,
    rubric,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [pending, setPending] = useState<UploadPending>({
        uploading: 0,
        failed: 0,
    });
    const form = useForm({
        title: assignment?.title ?? '',
        instructions: assignment?.instructions ?? '',
        max_points: assignment?.maxPoints ?? '',
        module_id: assignment?.moduleId ? String(assignment.moduleId) : 'none',
        category_id: assignment?.categoryId
            ? String(assignment.categoryId)
            : 'none',
        materials: assignment?.materials ?? ([] as UploadedFile[]),
        targets: initialTargets(sections, assignment === null),
    });
    const errors = form.errors as Record<string, string | undefined>;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (
            assignment &&
            affected.some((a) => a.submitted > 0) &&
            !(await ask({
                message: t(
                    'Students have already submitted in some sections. Save the changes for every section listed?',
                ),
                confirmLabel: t('Save'),
            }))
        ) {
            return;
        }

        form.transform((data) => ({
            title: data.title,
            instructions: data.instructions || null,
            max_points: data.max_points === '' ? null : data.max_points,
            module_id:
                data.module_id === 'none' ? null : Number(data.module_id),
            category_id:
                data.category_id === 'none' ? null : Number(data.category_id),
            material_file_ids: data.materials.map((f) => f.id),
            targets: serializeTargets(data.targets),
        }));

        const options = { onError: notifyFirstError };

        if (assignment) {
            form.put(path(`assignments/${assignment.id}`), options);
        } else {
            form.post(path(`courses/${course.id}/assignments`), options);
        }
    };

    return (
        <>
            <Head
                title={assignment ? t('Edit assignment') : t('New assignment')}
            />
            <PageBody>
                <PageHeader
                    title={
                        assignment ? t('Edit assignment') : t('New assignment')
                    }
                    eyebrow={
                        <>
                            <Badge className="tabular">{course.code}</Badge>
                            <span className="truncate">{course.title}</span>
                        </>
                    }
                    back={{
                        href: path(`courses/${course.id}`),
                        label: course.title,
                    }}
                />

                {assignment && affected.length > 0 && (
                    // CNT-3: what the edit reaches, before saving.
                    <div
                        role="note"
                        className="flex gap-3 rounded-lg bg-status-returned-soft p-4 text-sm"
                    >
                        <TriangleAlert
                            aria-hidden="true"
                            className="size-5 shrink-0 text-status-returned"
                        />
                        <div>
                            <p className="font-medium">
                                {t('Changes apply to every section below')}
                            </p>
                            <ul className="mt-1">
                                {affected.map((a) => (
                                    <li key={a.section}>
                                        {a.section}:{' '}
                                        {a.submitted > 0
                                            ? t(':count already submitted', {
                                                  count: a.submitted,
                                              })
                                            : t('nobody has submitted yet')}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}

                <form onSubmit={submit} className="space-y-6">
                    <section className="max-w-3xl space-y-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
                        <Field
                            label={t('Title')}
                            htmlFor="title"
                            error={form.errors.title}
                        >
                            <Input
                                id="title"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                required
                            />
                        </Field>
                        <Field label={t('Instructions')} htmlFor="instructions">
                            <Textarea
                                id="instructions"
                                rows={8}
                                value={form.data.instructions}
                                onChange={(e) =>
                                    form.setData('instructions', e.target.value)
                                }
                            />
                        </Field>
                        <div className="grid gap-5 sm:grid-cols-3">
                            <Field
                                label={t('Points')}
                                htmlFor="max_points"
                                error={form.errors.max_points}
                            >
                                {rubric.length > 0 ? (
                                    <>
                                        {/* Set by the rubric: the sum of its criteria. */}
                                        <Input
                                            id="max_points"
                                            readOnly
                                            value={rubric.reduce(
                                                (sum, c) =>
                                                    sum +
                                                    (Number(c.points) || 0),
                                                0,
                                            )}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            {t(
                                                'The total of the rubric below. Change the criteria to change it.',
                                            )}
                                        </p>
                                    </>
                                ) : (
                                    <Input
                                        id="max_points"
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        inputMode="decimal"
                                        value={form.data.max_points}
                                        onChange={(e) =>
                                            form.setData(
                                                'max_points',
                                                e.target.value,
                                            )
                                        }
                                    />
                                )}
                            </Field>
                            <ModuleAndCategory
                                form={form}
                                modules={modules}
                                categories={categories}
                            />
                        </div>
                        <div className="grid gap-2">
                            <span className="text-sm font-medium">
                                {t('Materials')}
                            </span>
                            <FileUploader
                                value={form.data.materials}
                                onChange={(files) =>
                                    form.setData('materials', files)
                                }
                                onPendingChange={setPending}
                            />
                        </div>
                    </section>

                    <PublicationTargets
                        sections={sections}
                        value={form.data.targets}
                        onChange={(targets) => form.setData('targets', targets)}
                        errors={errors}
                        onReverted={(next) => {
                            // Saved already: the form starts from the new state.
                            const targets = initialTargets(next, false);
                            form.setDefaults('targets', targets);
                            form.setData('targets', targets);
                        }}
                    />

                    {assignment && (
                        <RubricEditor
                            assignmentId={assignment.id}
                            initial={rubric}
                        />
                    )}

                    {/* Nothing changed, nothing to save. A file still uploading would be left out. */}
                    <Button
                        type="submit"
                        className="self-start"
                        disabled={
                            form.processing ||
                            !form.isDirty ||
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
                                <Save aria-hidden="true" />
                                {t('Save')}
                            </>
                        )}
                    </Button>
                </form>
            </PageBody>
        </>
    );
}

function RubricEditor({
    assignmentId,
    initial,
}: {
    assignmentId: number;
    initial: Props['rubric'];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm<{
        criteria: { id?: number; title: string; points: string }[];
    }>({
        criteria: initial.map((c) => ({
            id: c.id,
            title: c.title,
            points: c.points,
        })),
    });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <section
            aria-labelledby="rubric-title"
            className="max-w-3xl space-y-4 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
        >
            <h2 id="rubric-title" className="text-lg font-semibold">
                {t('Rubric')}
            </h2>
            <p className="text-sm text-muted-foreground">
                {t(
                    'Optional. Graders score each criterion and the total becomes the draft grade. Once saved, the work is worth the total of the criteria.',
                )}
            </p>
            {form.data.criteria.length === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-5 text-sm text-muted-foreground">
                    {t(
                        'No criteria yet. Add one for each thing you grade, such as "Content" 5 points and "Presentation" 3 points.',
                    )}
                </p>
            ) : (
                <div className="grid gap-2">
                    {/* Column names, so the two boxes in each row are clear. */}
                    <div
                        aria-hidden="true"
                        className="grid grid-cols-[1fr_7rem_2.25rem] gap-2 text-sm font-medium text-muted-foreground"
                    >
                        <span>{t('Criterion')}</span>
                        <span>{t('Points')}</span>
                    </div>
                    <ul className="grid gap-2">
                        {form.data.criteria.map((c, i) => (
                            <li
                                key={i}
                                className="grid grid-cols-[1fr_7rem_2.25rem] items-start gap-2"
                            >
                                <div className="grid gap-1">
                                    <Input
                                        aria-label={t('Criterion :n', {
                                            n: i + 1,
                                        })}
                                        placeholder={t('e.g. Content')}
                                        value={c.title}
                                        aria-invalid={
                                            errors[`criteria.${i}.title`]
                                                ? true
                                                : undefined
                                        }
                                        onChange={(e) =>
                                            form.setData(
                                                'criteria',
                                                form.data.criteria.map((x, j) =>
                                                    j === i
                                                        ? {
                                                              ...x,
                                                              title: e.target
                                                                  .value,
                                                          }
                                                        : x,
                                                ),
                                            )
                                        }
                                    />
                                    <InputError
                                        message={errors[`criteria.${i}.title`]}
                                    />
                                </div>
                                <div className="grid gap-1">
                                    <Input
                                        aria-label={t(
                                            'Points of criterion :n',
                                            {
                                                n: i + 1,
                                            },
                                        )}
                                        placeholder={t('e.g. 5')}
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        value={c.points}
                                        aria-invalid={
                                            errors[`criteria.${i}.points`]
                                                ? true
                                                : undefined
                                        }
                                        onChange={(e) =>
                                            form.setData(
                                                'criteria',
                                                form.data.criteria.map((x, j) =>
                                                    j === i
                                                        ? {
                                                              ...x,
                                                              points: e.target
                                                                  .value,
                                                          }
                                                        : x,
                                                ),
                                            )
                                        }
                                    />
                                    <InputError
                                        message={errors[`criteria.${i}.points`]}
                                    />
                                </div>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="hover:bg-destructive-soft"
                                    aria-label={t('Remove criterion')}
                                    onClick={() =>
                                        form.setData(
                                            'criteria',
                                            form.data.criteria.filter(
                                                (_, j) => j !== i,
                                            ),
                                        )
                                    }
                                >
                                    <Trash2
                                        aria-hidden="true"
                                        className="size-4 text-destructive"
                                    />
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <p className="text-sm text-muted-foreground">
                        {t('Total: :points points', {
                            points: form.data.criteria.reduce(
                                (sum, c) => sum + (Number(c.points) || 0),
                                0,
                            ),
                        })}
                    </p>
                </div>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        form.setData('criteria', [
                            ...form.data.criteria,
                            { title: '', points: '' },
                        ])
                    }
                >
                    <Plus aria-hidden="true" />
                    {t('Add criterion')}
                </Button>
                {/* Saves the rubric only; nothing changed, nothing to save. */}
                {(form.data.criteria.length > 0 || form.isDirty) && (
                    <Button
                        type="button"
                        size="sm"
                        disabled={form.processing || !form.isDirty}
                        onClick={() =>
                            form.put(
                                path(`assignments/${assignmentId}/rubric`),
                                {
                                    preserveScroll: true,
                                    onError: notifyFirstError,
                                },
                            )
                        }
                    >
                        {t('Save rubric')}
                    </Button>
                )}
            </div>
        </section>
    );
}
