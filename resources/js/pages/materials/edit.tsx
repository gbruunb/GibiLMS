import { Head, router, useForm } from '@inertiajs/react';
import {
    Eye,
    EyeOff,
    LoaderCircle,
    Plus,
    Save,
    Trash2,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { FileUploader } from '@/components/lms/file-uploader';
import type { UploadPending } from '@/components/lms/file-uploader';
import { MarkdownEditor } from '@/components/markdown/markdown-editor';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Field } from '@/components/ui-kit/field';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notifyFirstError } from '@/lib/notify';
import type { UploadedFile } from '@/lib/upload';

type Link = { url: string; title: string };
type Props = {
    course: { id: number; code: string; title: string };
    modules: { id: number; title: string }[];
    sections: { id: number; name: string }[];
    material: {
        id: number;
        title: string;
        body: string;
        published: boolean;
        sectionIds: number[] | null;
        files: UploadedFile[];
        links: Link[];
    } | null;
    moduleId: number | null;
};

/** New or edited course material: text, files and links, in a unit. */
export default function MaterialEdit({
    course,
    modules,
    sections,
    material,
    moduleId,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const [pending, setPending] = useState<UploadPending>({
        uploading: 0,
        failed: 0,
    });
    const form = useForm({
        title: material?.title ?? '',
        module_id: moduleId ? String(moduleId) : 'none',
        body: material?.body ?? '',
        files: material?.files ?? ([] as UploadedFile[]),
        links: material?.links ?? ([] as Link[]),
        publish: material ? material.published : true,
        // Empty: every section.
        section_ids: material?.sectionIds ?? ([] as number[]),
    });
    const someSections = form.data.section_ids.length > 0;
    const errors = form.errors as Record<string, string | undefined>;
    const heading = material ? t('Edit material') : t('New material');

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            title: data.title,
            body: data.body.trim() === '' ? null : data.body,
            module_id:
                data.module_id === 'none' ? null : Number(data.module_id),
            publish: data.publish,
            section_ids: data.section_ids.length > 0 ? data.section_ids : null,
            file_ids: data.files.map((f) => f.id),
            links: data.links
                .filter((l) => l.url.trim() !== '')
                .map((l) => ({ url: l.url.trim(), title: l.title.trim() })),
        }));

        const options = { onError: notifyFirstError };

        if (material) {
            form.put(path(`materials/${material.id}`), options);
        } else {
            form.post(path(`courses/${course.id}/materials`), options);
        }
    };

    const setLink = (i: number, patch: Partial<Link>) =>
        form.setData(
            'links',
            form.data.links.map((l, j) => (j === i ? { ...l, ...patch } : l)),
        );

    return (
        <>
            <Head title={heading} />
            <PageBody>
                <PageHeader
                    title={heading}
                    eyebrow={
                        <>
                            <Badge className="tabular">{course.code}</Badge>
                            <span className="truncate">{course.title}</span>
                        </>
                    }
                    back={
                        material
                            ? {
                                  href: path(`materials/${material.id}`),
                                  label: material.title,
                              }
                            : {
                                  href: path(`courses/${course.id}`),
                                  label: course.title,
                              }
                    }
                />

                <form onSubmit={submit} className="max-w-3xl space-y-6">
                    <section className="space-y-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
                        <div className="grid items-start gap-5 sm:grid-cols-[minmax(0,1fr)_16rem]">
                            <Field
                                label={t('Name')}
                                htmlFor="title"
                                error={form.errors.title}
                            >
                                <Input
                                    id="title"
                                    value={form.data.title}
                                    onChange={(e) =>
                                        form.setData('title', e.target.value)
                                    }
                                    aria-invalid={
                                        form.errors.title ? true : undefined
                                    }
                                    required
                                />
                            </Field>
                            <Field
                                label={t('Unit')}
                                htmlFor="module"
                                error={form.errors.module_id}
                            >
                                <Select
                                    value={form.data.module_id}
                                    onValueChange={(v) =>
                                        form.setData('module_id', v)
                                    }
                                >
                                    <SelectTrigger id="module">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">
                                            {t('Not in a unit')}
                                        </SelectItem>
                                        {modules.map((m) => (
                                            <SelectItem
                                                key={m.id}
                                                value={String(m.id)}
                                            >
                                                {m.title}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                        </div>

                        <Field
                            label={t('Content')}
                            htmlFor="body"
                            optional={t('Optional')}
                            error={form.errors.body}
                        >
                            <MarkdownEditor
                                id="body"
                                label={t('Content')}
                                value={form.data.body}
                                onChange={(v) => form.setData('body', v)}
                                placeholder={t(
                                    'Notes, a summary, or what to read first',
                                )}
                                invalid={!!form.errors.body}
                                minRows={6}
                                uploadBase={path('')}
                            />
                        </Field>

                        <div className="grid gap-2">
                            <span className="text-sm font-medium">
                                {t('Files')}
                            </span>
                            <FileUploader
                                value={form.data.files}
                                onChange={(files) =>
                                    form.setData('files', files)
                                }
                                onPendingChange={setPending}
                            />
                        </div>

                        <fieldset className="space-y-2">
                            <legend className="mb-2 text-sm font-medium">
                                {t('Links')}
                            </legend>
                            {form.data.links.map((link, i) => (
                                <div key={i} className="space-y-1">
                                    <div className="flex items-start gap-2">
                                        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                                            <Input
                                                type="url"
                                                aria-label={t(
                                                    'Link address :n',
                                                    { n: i + 1 },
                                                )}
                                                placeholder="https://"
                                                value={link.url}
                                                onChange={(e) =>
                                                    setLink(i, {
                                                        url: e.target.value,
                                                    })
                                                }
                                                aria-invalid={
                                                    errors[`links.${i}.url`]
                                                        ? true
                                                        : undefined
                                                }
                                            />
                                            <Input
                                                aria-label={t('Link name :n', {
                                                    n: i + 1,
                                                })}
                                                placeholder={t(
                                                    'Name shown (optional)',
                                                )}
                                                value={link.title}
                                                onChange={(e) =>
                                                    setLink(i, {
                                                        title: e.target.value,
                                                    })
                                                }
                                            />
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            aria-label={t('Remove link')}
                                            onClick={() =>
                                                form.setData(
                                                    'links',
                                                    form.data.links.filter(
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
                                    <InputError
                                        message={errors[`links.${i}.url`]}
                                    />
                                </div>
                            ))}
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                    form.setData('links', [
                                        ...form.data.links,
                                        { url: '', title: '' },
                                    ])
                                }
                            >
                                <Plus aria-hidden="true" />
                                {t('Add a link')}
                            </Button>
                        </fieldset>
                    </section>

                    <section className="space-y-4 rounded-xl border bg-card p-5 shadow-xs sm:p-6">
                        <h2 className="font-semibold">{t('Who sees it')}</h2>
                        <ToggleGroup
                            type="single"
                            variant="outline"
                            value={form.data.publish ? 'publish' : 'draft'}
                            onValueChange={(v) =>
                                v && form.setData('publish', v === 'publish')
                            }
                            aria-label={t('Who sees it')}
                        >
                            <ToggleGroupItem value="publish">
                                <Eye aria-hidden="true" />
                                {t('Publish to students')}
                            </ToggleGroupItem>
                            <ToggleGroupItem value="draft">
                                <EyeOff aria-hidden="true" />
                                {t('Keep as draft')}
                            </ToggleGroupItem>
                        </ToggleGroup>

                        {sections.length > 1 && (
                            <fieldset className="space-y-3">
                                <legend className="mb-2 text-sm font-medium">
                                    {t('Sections')}
                                </legend>
                                <RadioGroup
                                    value={someSections ? 'some' : 'all'}
                                    onValueChange={(v) =>
                                        form.setData(
                                            'section_ids',
                                            v === 'all' ? [] : [sections[0].id],
                                        )
                                    }
                                    className="gap-2"
                                >
                                    <div className="flex items-center gap-2">
                                        <RadioGroupItem
                                            value="all"
                                            id="sections-all"
                                        />
                                        <Label
                                            htmlFor="sections-all"
                                            className="font-normal"
                                        >
                                            {t('Every section')}
                                        </Label>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <RadioGroupItem
                                            value="some"
                                            id="sections-some"
                                        />
                                        <Label
                                            htmlFor="sections-some"
                                            className="font-normal"
                                        >
                                            {t('Only some sections')}
                                        </Label>
                                    </div>
                                </RadioGroup>
                                {someSections && (
                                    <div className="flex flex-wrap gap-x-5 gap-y-2 pl-6">
                                        {sections.map((sec) => (
                                            <label
                                                key={sec.id}
                                                className="flex items-center gap-2 text-sm"
                                            >
                                                <Checkbox
                                                    checked={form.data.section_ids.includes(
                                                        sec.id,
                                                    )}
                                                    onCheckedChange={(c) => {
                                                        const next = c
                                                            ? [
                                                                  ...form.data
                                                                      .section_ids,
                                                                  sec.id,
                                                              ]
                                                            : form.data.section_ids.filter(
                                                                  (id) =>
                                                                      id !==
                                                                      sec.id,
                                                              );
                                                        // Unticking the last one means every section again.
                                                        form.setData(
                                                            'section_ids',
                                                            next,
                                                        );
                                                    }}
                                                />
                                                {sec.name}
                                            </label>
                                        ))}
                                    </div>
                                )}
                                <InputError
                                    message={
                                        errors.section_ids ??
                                        errors['section_ids.0']
                                    }
                                />
                            </fieldset>
                        )}

                        <p className="text-sm text-muted-foreground">
                            {!form.data.publish
                                ? t(
                                      'Only the teaching staff see it until you publish.',
                                  )
                                : someSections
                                  ? t(
                                        'Students of the chosen sections see it as soon as you save, and get a notification.',
                                    )
                                  : t(
                                        'Every section of this course sees it as soon as you save, and students get a notification.',
                                    )}
                        </p>
                    </section>

                    <div className="flex flex-wrap items-center gap-3">
                        {/* Nothing changed, nothing to save. A file still uploading would be left out. */}
                        <Button
                            type="submit"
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
                        {material && (
                            <Button
                                type="button"
                                variant="outline"
                                className="text-destructive hover:bg-destructive-soft hover:text-destructive"
                                onClick={async () => {
                                    if (
                                        await ask({
                                            message: t(
                                                'Delete this material? Students will no longer see it or its files.',
                                            ),
                                            confirmLabel: t('Delete material'),
                                            destructive: true,
                                        })
                                    ) {
                                        router.delete(
                                            path(`materials/${material.id}`),
                                        );
                                    }
                                }}
                            >
                                <Trash2 aria-hidden="true" />
                                {t('Delete material')}
                            </Button>
                        )}
                    </div>
                </form>
            </PageBody>
        </>
    );
}
