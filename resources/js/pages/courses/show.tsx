import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Archive,
    ArchiveRestore,
    ArrowDown,
    ArrowUp,
    BookMarked,
    BookOpen,
    BookPlus,
    Eye,
    FileQuestion,
    FilePlus2,
    FileText,
    Layers,
    Pencil,
    Plus,
    Table2,
    Trash2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/feedback/empty-state';
import InputError from '@/components/input-error';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { formatDateTime } from '@/lib/datetime';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import type { PublishStatus } from '@/types';

type Publication = {
    id: number;
    section: string;
    status: PublishStatus;
    dueAt: string | null;
};
type AssignmentRow = {
    id: number;
    title: string;
    type: 'assignment' | 'quiz';
    moduleId: number | null;
    maxPoints: string | null;
    publications: Publication[];
};
type MaterialRow = {
    id: number;
    title: string;
    moduleId: number | null;
    published: boolean;
    attachments: number;
    sections: number | null;
};
type Props = {
    course: {
        id: number;
        code: string;
        title: string;
        countMissingAsZero: boolean;
    };
    sections: {
        id: number;
        name: string;
        role: 'instructor' | 'ta' | 'student' | null;
        archived: boolean;
        students: number;
        canViewRoster: boolean;
    }[];
    modules: { id: number; title: string }[];
    assignments: AssignmentRow[];
    materials: MaterialRow[];
    archived: boolean;
    deletable: boolean;
    can: {
        archive: boolean;
        manage: boolean;
        grade: boolean;
        createSection: boolean;
    };
};

// Your role in each section, shown next to its name (UAT-CLS-06).
const sectionRoles = {
    instructor: { label: 'Instructor', variant: 'default' },
    ta: { label: 'Teaching assistant', variant: 'private' },
    student: { label: 'Student', variant: 'neutral' },
} as const;

/** Course page for teaching staff: units, work and sections (CNT-1, CNT-2). */
export default function CourseShow({
    course,
    sections,
    modules,
    assignments,
    materials,
    archived,
    deletable,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const groups = [
        ...modules.map((m) => ({
            module: m,
            items: assignments.filter((a) => a.moduleId === m.id),
            docs: materials.filter((x) => x.moduleId === m.id),
        })),
        {
            module: null,
            items: assignments.filter((a) => a.moduleId === null),
            docs: materials.filter((x) => x.moduleId === null),
        },
    ];

    return (
        <>
            <Head title={`${course.code} ${course.title}`} />
            <PageBody>
                <PageHeader
                    title={course.title}
                    eyebrow={<Badge className="tabular">{course.code}</Badge>}
                    meta={
                        <>
                            <Badge variant="neutral">
                                <Users aria-hidden="true" />
                                {t(':count sections', {
                                    count: sections.length,
                                })}
                            </Badge>
                            <Badge variant="neutral">
                                <FileText aria-hidden="true" />
                                {t(':count items', {
                                    count:
                                        assignments.length + materials.length,
                                })}
                            </Badge>
                        </>
                    }
                    back={{ href: path('courses'), label: t('Courses') }}
                    actions={
                        <>
                            {can.grade && (
                                <Button variant="outline" asChild>
                                    <Link
                                        href={path(
                                            `courses/${course.id}/gradebook`,
                                        )}
                                    >
                                        <Table2 aria-hidden="true" />
                                        {t('Gradebook')}
                                    </Link>
                                </Button>
                            )}
                            {can.manage && (
                                <>
                                    <Button variant="outline" asChild>
                                        <Link
                                            href={path(
                                                `courses/${course.id}/quizzes/create`,
                                            )}
                                        >
                                            <FileQuestion aria-hidden="true" />
                                            {t('New quiz')}
                                        </Link>
                                    </Button>
                                    <Button variant="outline" asChild>
                                        <Link
                                            href={path(
                                                `courses/${course.id}/materials/create`,
                                            )}
                                        >
                                            <BookPlus aria-hidden="true" />
                                            {t('New material')}
                                        </Link>
                                    </Button>
                                    <Button asChild>
                                        <Link
                                            href={path(
                                                `courses/${course.id}/assignments/create`,
                                            )}
                                        >
                                            <FilePlus2 aria-hidden="true" />
                                            {t('New assignment')}
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </>
                    }
                />

                {archived && (
                    <div
                        role="note"
                        className="flex flex-col gap-3 rounded-lg bg-status-returned-soft px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                        <p>
                            {t(
                                'This course is archived: it is off the course list and My work, and nobody can join it.',
                            )}
                        </p>
                        {can.archive && (
                            <Button
                                size="sm"
                                variant="outline"
                                className="self-start bg-card sm:self-auto"
                                onClick={() =>
                                    router.post(
                                        path(`courses/${course.id}/unarchive`),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                <ArchiveRestore aria-hidden="true" />
                                {t('Restore course')}
                            </Button>
                        )}
                    </div>
                )}

                <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <section
                        aria-labelledby="content-title"
                        className="space-y-6"
                    >
                        <h2 id="content-title" className="sr-only">
                            {t('Course content')}
                        </h2>
                        {assignments.length === 0 &&
                            materials.length === 0 &&
                            modules.length === 0 && (
                                <div className="rounded-xl border border-dashed bg-card">
                                    <EmptyState
                                        icon={BookMarked}
                                        title={t('No content yet')}
                                        description={
                                            can.manage
                                                ? t(
                                                      'Add a unit or week, then create materials and assignments in it.',
                                                  )
                                                : undefined
                                        }
                                    />
                                </div>
                            )}
                        {groups.map(({ module, items, docs }, index) =>
                            module === null &&
                            items.length === 0 &&
                            docs.length === 0 ? null : (
                                <ModuleBlock
                                    key={module?.id ?? 'none'}
                                    course={course}
                                    module={module}
                                    items={items}
                                    docs={docs}
                                    canManage={can.manage}
                                    first={index === 0}
                                    last={index === modules.length - 1}
                                    order={modules.map((m) => m.id)}
                                />
                            ),
                        )}
                        {can.manage && <AddModule courseId={course.id} />}
                    </section>

                    <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
                        <section
                            aria-labelledby="sections-title"
                            className="space-y-3 rounded-xl border bg-card p-4 shadow-xs"
                        >
                            <h2 id="sections-title" className="font-semibold">
                                {t('Sections')}
                            </h2>
                            <ul className="divide-y overflow-hidden rounded-lg border">
                                {sections.map((s) => (
                                    <li
                                        key={s.id}
                                        className="flex items-center gap-3 px-3 py-2.5"
                                    >
                                        <div className="grid min-w-0 flex-1 justify-items-start gap-1">
                                            <Link
                                                href={path(`sections/${s.id}`)}
                                                className="max-w-full truncate font-semibold hover:text-primary"
                                            >
                                                {s.name}
                                            </Link>
                                            {s.role && (
                                                <Badge
                                                    variant={
                                                        sectionRoles[s.role]
                                                            .variant
                                                    }
                                                    size="sm"
                                                >
                                                    {t(
                                                        sectionRoles[s.role]
                                                            .label,
                                                    )}
                                                </Badge>
                                            )}
                                        </div>
                                        <span className="tabular shrink-0 text-sm text-muted-foreground">
                                            {t(':count students', {
                                                count: s.students,
                                            })}
                                        </span>
                                        {s.canViewRoster ? (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="size-8 shrink-0"
                                                asChild
                                            >
                                                <Link
                                                    href={path(
                                                        `sections/${s.id}/members`,
                                                    )}
                                                    aria-label={t(
                                                        'Members of :name',
                                                        { name: s.name },
                                                    )}
                                                >
                                                    <Users
                                                        aria-hidden="true"
                                                        className="size-4"
                                                    />
                                                </Link>
                                            </Button>
                                        ) : (
                                            // Keeps the student counts lined up.
                                            <span
                                                aria-hidden="true"
                                                className="size-8 shrink-0"
                                            />
                                        )}
                                    </li>
                                ))}
                            </ul>
                            {can.createSection && (
                                <AddSection courseId={course.id} />
                            )}
                        </section>

                        {can.manage && (
                            <section
                                aria-labelledby="settings-title"
                                className="space-y-3 rounded-xl border bg-card p-4 shadow-xs"
                            >
                                <h2
                                    id="settings-title"
                                    className="font-semibold"
                                >
                                    {t('Grading rules')}
                                </h2>
                                <div className="flex items-start gap-3">
                                    <Switch
                                        id="missing-zero"
                                        checked={course.countMissingAsZero}
                                        onCheckedChange={(checked) =>
                                            router.patch(
                                                path(
                                                    `courses/${course.id}/settings`,
                                                ),
                                                {
                                                    count_missing_as_zero:
                                                        checked,
                                                },
                                                { preserveScroll: true },
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="missing-zero"
                                        className="leading-normal font-normal"
                                    >
                                        {t('Count missing work as 0 in totals')}
                                        <span className="block text-sm text-muted-foreground">
                                            {t(
                                                'Off by default: unsubmitted work is left out of totals (GRD-7).',
                                            )}
                                        </span>
                                    </Label>
                                </div>
                            </section>
                        )}

                        {can.archive && (
                            <section
                                aria-labelledby="course-admin-title"
                                className="space-y-3 rounded-xl border bg-card p-4 shadow-xs"
                            >
                                <h2
                                    id="course-admin-title"
                                    className="font-semibold"
                                >
                                    {t('Course')}
                                </h2>
                                {!archived && (
                                    <div className="space-y-1.5">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={async () => {
                                                if (
                                                    await ask({
                                                        message: t(
                                                            'Archive this course? It leaves the course list and My work for everyone, and nobody can join. You can restore it later.',
                                                        ),
                                                        confirmLabel:
                                                            t('Archive course'),
                                                    })
                                                ) {
                                                    router.post(
                                                        path(
                                                            `courses/${course.id}/archive`,
                                                        ),
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }
                                            }}
                                        >
                                            <Archive aria-hidden="true" />
                                            {t('Archive course')}
                                        </Button>
                                        <p className="text-sm text-muted-foreground">
                                            {t(
                                                'For a course that has ended. Work and grades are kept.',
                                            )}
                                        </p>
                                    </div>
                                )}
                                {deletable ? (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="text-destructive hover:bg-destructive-soft hover:text-destructive"
                                        onClick={async () => {
                                            if (
                                                await ask({
                                                    message: t(
                                                        'Delete this empty course? This cannot be undone.',
                                                    ),
                                                    confirmLabel:
                                                        t('Delete course'),
                                                    destructive: true,
                                                })
                                            ) {
                                                router.delete(
                                                    path(
                                                        `courses/${course.id}`,
                                                    ),
                                                );
                                            }
                                        }}
                                    >
                                        <Trash2 aria-hidden="true" />
                                        {t('Delete course')}
                                    </Button>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        {t(
                                            'Only a course with no work, materials, posts or students can be deleted.',
                                        )}
                                    </p>
                                )}
                            </section>
                        )}
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

function ModuleBlock({
    course,
    module,
    items,
    docs,
    canManage,
    first,
    last,
    order,
}: {
    course: Props['course'];
    module: { id: number; title: string } | null;
    items: AssignmentRow[];
    docs: MaterialRow[];
    canManage: boolean;
    first: boolean;
    last: boolean;
    order: number[];
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [editing, setEditing] = useState(false);
    const form = useForm({ title: module?.title ?? '' });
    const statusLabel = {
        draft: t('Draft'),
        scheduled: t('Scheduled'),
        published: t('Published'),
    };

    // Keyboard-friendly reordering (CNT-1): move a unit up or down.
    const move = (direction: -1 | 1) => {
        if (!module) return;
        const index = order.indexOf(module.id);
        const next = [...order];
        [next[index], next[index + direction]] = [
            next[index + direction],
            next[index],
        ];
        router.put(
            path(`courses/${course.id}/order`),
            { modules: next },
            { preserveScroll: true },
        );
    };

    return (
        <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
            <div className="flex min-h-12 items-center gap-2 border-b bg-surface px-4 py-2">
                {editing && module ? (
                    <form
                        className="flex flex-1 items-center gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            form.patch(
                                path(
                                    `courses/${course.id}/modules/${module.id}`,
                                ),
                                {
                                    onSuccess: () => setEditing(false),
                                    preserveScroll: true,
                                },
                            );
                        }}
                    >
                        <Input
                            aria-label={t('Unit name')}
                            value={form.data.title}
                            onChange={(e) =>
                                form.setData('title', e.target.value)
                            }
                            autoFocus
                        />
                        <Button
                            size="sm"
                            type="submit"
                            disabled={
                                form.processing ||
                                !form.isDirty ||
                                form.data.title.trim() === ''
                            }
                        >
                            {t('Save')}
                        </Button>
                    </form>
                ) : (
                    <h3 className="flex flex-1 items-center gap-2 font-semibold">
                        <Layers
                            aria-hidden="true"
                            className="size-4 text-muted-foreground"
                        />
                        {module?.title ?? t('Not in a unit')}
                        <Badge variant="neutral" size="sm" className="tabular">
                            {items.length + docs.length}
                        </Badge>
                    </h3>
                )}
                {canManage && module && !editing && (
                    <div className="flex">
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className={first ? 'invisible' : undefined}
                            aria-hidden={first || undefined}
                            onClick={() => move(-1)}
                            aria-label={t('Move up')}
                        >
                            <ArrowUp aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            className={last ? 'invisible' : undefined}
                            aria-hidden={last || undefined}
                            onClick={() => move(1)}
                            aria-label={t('Move down')}
                        >
                            <ArrowDown aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setEditing(true)}
                            aria-label={t('Rename')}
                        >
                            <Pencil aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('Delete unit')}
                            onClick={async () => {
                                if (
                                    await ask({
                                        message: t(
                                            'Delete this unit? Its materials and work stay in the course under "Not in a unit".',
                                        ),
                                        confirmLabel: t('Delete unit'),
                                        destructive: true,
                                    })
                                ) {
                                    router.delete(
                                        path(
                                            `courses/${course.id}/modules/${module.id}`,
                                        ),
                                        { preserveScroll: true },
                                    );
                                }
                            }}
                        >
                            <Trash2 aria-hidden="true" className="size-4" />
                        </Button>
                    </div>
                )}
            </div>
            {docs.length > 0 && (
                <ul aria-label={t('Materials')} className="divide-y border-b">
                    {docs.map((m, i) => (
                        <MaterialItem
                            key={m.id}
                            material={m}
                            canManage={canManage}
                            first={i === 0}
                            last={i === docs.length - 1}
                        />
                    ))}
                </ul>
            )}
            {items.length === 0 && docs.length === 0 ? (
                <p className="px-4 py-5 text-center text-sm text-muted-foreground">
                    {t('Nothing in this unit yet.')}
                </p>
            ) : items.length === 0 ? null : (
                <ul aria-label={t('Work')} className="divide-y">
                    {items.map((a) => (
                        <li
                            key={a.id}
                            className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
                        >
                            <span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground sm:flex">
                                {a.type === 'quiz' ? (
                                    <FileQuestion
                                        aria-label={t('Quiz')}
                                        className="size-5"
                                    />
                                ) : (
                                    <FileText
                                        aria-hidden="true"
                                        className="size-5"
                                    />
                                )}
                            </span>
                            <div className="min-w-0 flex-1 space-y-1.5">
                                <p className="font-semibold">{a.title}</p>
                                <ul className="flex flex-wrap gap-1.5">
                                    {a.publications.length === 0 && (
                                        <li>
                                            <Badge variant="outline">
                                                {t(
                                                    'Not published to any section',
                                                )}
                                            </Badge>
                                        </li>
                                    )}
                                    {a.publications.map((p) => {
                                        const label = `${p.section}: ${
                                            p.status === 'published'
                                                ? p.dueAt
                                                    ? formatDateTime(p.dueAt)
                                                    : t('no due date')
                                                : statusLabel[p.status]
                                        }`;
                                        const variant =
                                            p.status === 'published'
                                                ? 'info'
                                                : p.status === 'scheduled'
                                                  ? 'warning'
                                                  : 'neutral';

                                        return (
                                            <li key={p.id}>
                                                {canManage ||
                                                p.status === 'published' ? (
                                                    <Badge
                                                        variant={variant}
                                                        asChild
                                                    >
                                                        <Link
                                                            href={path(
                                                                `publications/${p.id}/grading`,
                                                            )}
                                                            className="hover:brightness-95"
                                                        >
                                                            {label}
                                                        </Link>
                                                    </Badge>
                                                ) : (
                                                    <Badge variant={variant}>
                                                        {label}
                                                    </Badge>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                            {a.maxPoints && (
                                <Badge variant="outline" className="tabular">
                                    {t(':points pts', {
                                        points: Number(a.maxPoints),
                                    })}
                                </Badge>
                            )}
                            {canManage && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link
                                        href={
                                            a.type === 'quiz'
                                                ? path(`quizzes/${a.id}/edit`)
                                                : path(
                                                      `assignments/${a.id}/edit`,
                                                  )
                                        }
                                    >
                                        <Pencil aria-hidden="true" />
                                        {t('Edit')}
                                    </Link>
                                </Button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {canManage && (
                <div className="border-t px-2 py-1.5">
                    <Button variant="ghost" size="sm" asChild>
                        <Link
                            href={path(
                                `courses/${course.id}/materials/create${
                                    module ? `?module=${module.id}` : ''
                                }`,
                            )}
                        >
                            <Plus aria-hidden="true" />
                            {t('Add material here')}
                        </Link>
                    </Button>
                </div>
            )}
        </section>
    );
}

/** A material in a unit: open it, or (staff) reorder and edit it. */
function MaterialItem({
    material,
    canManage,
    first,
    last,
}: {
    material: MaterialRow;
    canManage: boolean;
    first: boolean;
    last: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const move = (direction: 'up' | 'down') =>
        router.post(
            path(`materials/${material.id}/move`),
            { direction },
            { preserveScroll: true },
        );

    return (
        <li className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40">
            <span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground sm:flex">
                <BookOpen aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
                <Link
                    href={path(`materials/${material.id}`)}
                    className="font-semibold hover:text-primary"
                >
                    {material.title}
                </Link>
                <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral" size="sm">
                        {t('Material')}
                    </Badge>
                    {!material.published && (
                        <Badge variant="warning" size="sm">
                            {t('Draft')}
                        </Badge>
                    )}
                    {canManage && material.sections !== null && (
                        <Badge variant="neutral" size="sm" className="tabular">
                            {t('Only :count sections', {
                                count: material.sections,
                            })}
                        </Badge>
                    )}
                    {material.attachments > 0 && (
                        <Badge variant="outline" size="sm" className="tabular">
                            {t(':count files and links', {
                                count: material.attachments,
                            })}
                        </Badge>
                    )}
                </div>
            </div>
            {canManage && (
                <div className="flex shrink-0 items-center">
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className={first ? 'invisible' : undefined}
                        aria-hidden={first || undefined}
                        onClick={() => move('up')}
                        aria-label={t('Move up')}
                    >
                        <ArrowUp aria-hidden="true" className="size-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className={last ? 'invisible' : undefined}
                        aria-hidden={last || undefined}
                        onClick={() => move('down')}
                        aria-label={t('Move down')}
                    >
                        <ArrowDown aria-hidden="true" className="size-4" />
                    </Button>
                    {!material.published && (
                        <Button
                            size="sm"
                            className="mr-2"
                            onClick={() =>
                                router.post(
                                    path(`materials/${material.id}/publish`),
                                    {},
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <Eye aria-hidden="true" />
                            {t('Publish')}
                        </Button>
                    )}
                    <Button variant="outline" size="sm" asChild>
                        <Link href={path(`materials/${material.id}/edit`)}>
                            <Pencil aria-hidden="true" />
                            {t('Edit')}
                        </Link>
                    </Button>
                </div>
            )}
        </li>
    );
}

function AddModule({ courseId }: { courseId: number }) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ title: '' });

    return (
        <form
            className="flex items-start gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(path(`courses/${courseId}/modules`), {
                    onSuccess: () => form.reset(),
                    preserveScroll: true,
                });
            }}
        >
            <div className="flex-1">
                <Input
                    aria-label={t('New unit or week')}
                    placeholder={t('New unit or week, e.g. Week 1')}
                    value={form.data.title}
                    onChange={(e) => form.setData('title', e.target.value)}
                />
                <InputError message={form.errors.title} />
            </div>
            <Button
                type="submit"
                variant="outline"
                disabled={form.processing || form.data.title === ''}
            >
                <Plus aria-hidden="true" />
                {t('Add unit')}
            </Button>
        </form>
    );
}

function AddSection({ courseId }: { courseId: number }) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ name: '' });

    return (
        <form
            className="flex items-start gap-2"
            onSubmit={(e) => {
                e.preventDefault();
                form.post(path(`courses/${courseId}/sections`));
            }}
        >
            <div className="flex-1">
                <Input
                    aria-label={t('New section name')}
                    placeholder={t('New section name')}
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
            </div>
            <Button
                type="submit"
                variant="outline"
                size="icon"
                aria-label={t('Add section')}
                disabled={form.data.name === ''}
            >
                <Plus aria-hidden="true" />
            </Button>
        </form>
    );
}
