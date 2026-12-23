import { Head, useForm, usePage } from '@inertiajs/react';
import { Plus, Save, Trash2, TriangleAlert } from 'lucide-react';
import InputError from '@/components/input-error';
import { DrivePicker } from '@/components/lms/drive-picker';
import { FileUploader } from '@/components/lms/file-uploader';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ModuleAndCategory } from '@/components/lms/module-category-fields';
import {
    initialTargets,
    PublicationTargets,
    serializeTargets,
} from '@/components/lms/publication-targets';
import type { SectionTarget } from '@/components/lms/publication-targets';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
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
        driveMaterials: {
            id: number;
            name: string;
            size: number;
            mode: 'view' | 'copy';
        }[];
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
    const form = useForm({
        title: assignment?.title ?? '',
        instructions: assignment?.instructions ?? '',
        max_points: assignment?.maxPoints ?? '',
        module_id: assignment?.moduleId ? String(assignment.moduleId) : 'none',
        category_id: assignment?.categoryId
            ? String(assignment.categoryId)
            : 'none',
        materials: assignment?.materials ?? ([] as UploadedFile[]),
        drive_materials: (assignment?.driveMaterials ?? []).map((m) => ({
            file_id: m.id,
            name: m.name,
            mode: m.mode,
        })),
        targets: initialTargets(sections, assignment === null),
    });
    const errors = form.errors as Record<string, string | undefined>;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        if (
            assignment &&
            affected.some((a) => a.submitted > 0) &&
            !window.confirm(
                t(
                    'Students have already submitted in some sections. Save the changes for every section listed?',
                ),
            )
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
            drive_materials: data.drive_materials.map(({ file_id, mode }) => ({
                file_id,
                mode,
            })),
            targets: serializeTargets(data.targets),
        }));

        if (assignment) {
            form.put(path(`assignments/${assignment.id}`));
        } else {
            form.post(path(`courses/${course.id}/assignments`));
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
                    description={`${course.code} ${course.title}`}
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

                <form onSubmit={submit} className="space-y-10">
                    <section className="max-w-2xl space-y-5">
                        <div className="grid gap-2">
                            <Label htmlFor="title">{t('Title')}</Label>
                            <Input
                                id="title"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                required
                            />
                            <InputError message={form.errors.title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="instructions">
                                {t('Instructions')}
                            </Label>
                            <Textarea
                                id="instructions"
                                rows={8}
                                value={form.data.instructions}
                                onChange={(e) =>
                                    form.setData('instructions', e.target.value)
                                }
                            />
                        </div>
                        <div className="grid gap-5 sm:grid-cols-3">
                            <div className="grid gap-2">
                                <Label htmlFor="max_points">
                                    {t('Points')}
                                </Label>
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
                                <InputError message={form.errors.max_points} />
                            </div>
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
                            />
                        </div>
                        <DriveTemplates
                            value={form.data.drive_materials}
                            onChange={(v) => form.setData('drive_materials', v)}
                        />
                    </section>

                    <PublicationTargets
                        sections={sections}
                        value={form.data.targets}
                        onChange={(targets) => form.setData('targets', targets)}
                        errors={errors}
                    />

                    {assignment && (
                        <RubricEditor
                            assignmentId={assignment.id}
                            initial={rubric}
                        />
                    )}

                    <Button type="submit" disabled={form.processing}>
                        <Save aria-hidden="true" />
                        {t('Save')}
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

    return (
        <section aria-labelledby="rubric-title" className="max-w-2xl space-y-3">
            <h2 id="rubric-title" className="text-lg font-semibold">
                {t('Rubric')}
            </h2>
            <p className="text-sm text-muted-foreground">
                {t(
                    'Optional. Graders score each criterion and the total becomes the draft grade.',
                )}
            </p>
            <ul className="space-y-2">
                {form.data.criteria.map((c, i) => (
                    <li key={i} className="flex items-center gap-2">
                        <Input
                            aria-label={t('Criterion')}
                            placeholder={t('Criterion, e.g. Content')}
                            value={c.title}
                            onChange={(e) =>
                                form.setData(
                                    'criteria',
                                    form.data.criteria.map((x, j) =>
                                        j === i
                                            ? { ...x, title: e.target.value }
                                            : x,
                                    ),
                                )
                            }
                        />
                        <Input
                            aria-label={t('Points')}
                            className="w-24"
                            type="number"
                            min="0"
                            step="0.5"
                            value={c.points}
                            onChange={(e) =>
                                form.setData(
                                    'criteria',
                                    form.data.criteria.map((x, j) =>
                                        j === i
                                            ? { ...x, points: e.target.value }
                                            : x,
                                    ),
                                )
                            }
                        />
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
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
                            <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                    </li>
                ))}
            </ul>
            <div className="flex gap-2">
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
                {form.data.criteria.length > 0 && (
                    <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                            form.put(
                                path(`assignments/${assignmentId}/rubric`),
                                { preserveScroll: true },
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

type DriveMaterial = { file_id: number; name: string; mode: 'view' | 'copy' };

/**
 * Google Docs templates (spec step 1): students only view it, or each gets an
 * editable copy made with your account when the work is published.
 */
function DriveTemplates({
    value,
    onChange,
}: {
    value: DriveMaterial[];
    onChange: (v: DriveMaterial[]) => void;
}) {
    const t = useT();
    const { auth } = usePage().props;

    return (
        <div className="grid gap-2">
            <span className="text-sm font-medium">
                {t('Google Drive files')}
            </span>
            {value.length > 0 && (
                <ul className="divide-y rounded-lg border">
                    {value.map((m, i) => (
                        <li
                            key={m.file_id}
                            className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"
                        >
                            <span className="min-w-0 flex-1 truncate">
                                {m.name}
                            </span>
                            <Select
                                value={m.mode}
                                onValueChange={(mode) =>
                                    onChange(
                                        value.map((x, j) =>
                                            j === i
                                                ? {
                                                      ...x,
                                                      mode: mode as DriveMaterial['mode'],
                                                  }
                                                : x,
                                        ),
                                    )
                                }
                            >
                                <SelectTrigger
                                    className="w-56"
                                    aria-label={t('How students get :name', {
                                        name: m.name,
                                    })}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="view">
                                        {t('Students can view')}
                                    </SelectItem>
                                    <SelectItem value="copy">
                                        {t('Make a copy for each student')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t('Remove :name', { name: m.name })}
                                onClick={() =>
                                    onChange(value.filter((_, j) => j !== i))
                                }
                            >
                                <Trash2 aria-hidden="true" className="size-4" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
            <DrivePicker
                connected={auth.user.google_drive}
                label={t('Add from Google Drive')}
                onPicked={(files) =>
                    onChange([
                        ...value,
                        ...files.map((f) => ({
                            file_id: f.id,
                            name: f.name,
                            mode: 'view' as const,
                        })),
                    ])
                }
            />
        </div>
    );
}
