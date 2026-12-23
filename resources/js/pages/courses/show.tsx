import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    BookMarked,
    FileQuestion,
    FilePlus2,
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
        role: string | null;
        archived: boolean;
        students: number;
    }[];
    modules: { id: number; title: string }[];
    assignments: AssignmentRow[];
    can: { manage: boolean; grade: boolean; createSection: boolean };
};

/** Course page for teaching staff: units, work and sections (CNT-1, CNT-2). */
export default function CourseShow({
    course,
    sections,
    modules,
    assignments,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const groups = [
        ...modules.map((m) => ({
            module: m,
            items: assignments.filter((a) => a.moduleId === m.id),
        })),
        { module: null, items: assignments.filter((a) => a.moduleId === null) },
    ];

    return (
        <>
            <Head title={`${course.code} ${course.title}`} />
            <PageBody>
                <PageHeader
                    title={course.title}
                    description={<span className="tabular">{course.code}</span>}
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

                <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
                    <section
                        aria-labelledby="content-title"
                        className="space-y-6"
                    >
                        <h2 id="content-title" className="sr-only">
                            {t('Course content')}
                        </h2>
                        {assignments.length === 0 && modules.length === 0 && (
                            <EmptyState
                                icon={BookMarked}
                                title={t('No content yet')}
                                description={
                                    can.manage
                                        ? t(
                                              'Add a unit or week, then create assignments in it.',
                                          )
                                        : undefined
                                }
                            />
                        )}
                        {groups.map(({ module, items }, index) =>
                            module === null && items.length === 0 ? null : (
                                <ModuleBlock
                                    key={module?.id ?? 'none'}
                                    course={course}
                                    module={module}
                                    items={items}
                                    canManage={can.manage}
                                    first={index === 0}
                                    last={index === modules.length - 1}
                                    order={modules.map((m) => m.id)}
                                />
                            ),
                        )}
                        {can.manage && <AddModule courseId={course.id} />}
                    </section>

                    <aside className="space-y-8">
                        <section
                            aria-labelledby="sections-title"
                            className="space-y-3"
                        >
                            <h2 id="sections-title" className="font-semibold">
                                {t('Sections')}
                            </h2>
                            <ul className="divide-y rounded-lg border bg-card">
                                {sections.map((s) => (
                                    <li
                                        key={s.id}
                                        className="flex items-center gap-2 px-3 py-2.5"
                                    >
                                        <Link
                                            href={path(`sections/${s.id}`)}
                                            className="min-w-0 flex-1 truncate font-medium hover:underline"
                                        >
                                            {s.name}
                                        </Link>
                                        <span className="tabular text-sm text-muted-foreground">
                                            {t(':count students', {
                                                count: s.students,
                                            })}
                                        </span>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8"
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
                                className="space-y-3"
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
                                        className="leading-snug font-normal"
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
    canManage,
    first,
    last,
    order,
}: {
    course: Props['course'];
    module: { id: number; title: string } | null;
    items: AssignmentRow[];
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
        <section className="space-y-2">
            <div className="flex items-center gap-2">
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
                        <Button size="sm" type="submit">
                            {t('Save')}
                        </Button>
                    </form>
                ) : (
                    <h3 className="flex-1 font-semibold">
                        {module?.title ?? t('Not in a unit')}
                    </h3>
                )}
                {canManage && module && !editing && (
                    <div className="flex">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            disabled={first}
                            onClick={() => move(-1)}
                            aria-label={t('Move up')}
                        >
                            <ArrowUp aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            disabled={last}
                            onClick={() => move(1)}
                            aria-label={t('Move down')}
                        >
                            <ArrowDown aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            onClick={() => setEditing(true)}
                            aria-label={t('Rename')}
                        >
                            <Pencil aria-hidden="true" className="size-4" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            aria-label={t('Delete unit')}
                            onClick={() => {
                                if (
                                    window.confirm(
                                        t(
                                            'Delete this unit? Its work stays in the course under "Not in a unit".',
                                        ),
                                    )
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
            {items.length === 0 ? (
                <p className="rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
                    {t('No work in this unit yet.')}
                </p>
            ) : (
                <ul className="divide-y rounded-lg border bg-card">
                    {items.map((a) => (
                        <li
                            key={a.id}
                            className="flex flex-wrap items-center gap-3 px-4 py-3"
                        >
                            <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1.5 font-medium">
                                    {a.type === 'quiz' && (
                                        <FileQuestion
                                            aria-label={t('Quiz')}
                                            className="size-4 text-muted-foreground"
                                        />
                                    )}
                                    {a.title}
                                </p>
                                <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                                    {a.publications.length === 0 && (
                                        <li>
                                            {t('Not published to any section')}
                                        </li>
                                    )}
                                    {a.publications.map((p) => (
                                        <li key={p.id}>
                                            {canManage ||
                                            p.status === 'published' ? (
                                                <Link
                                                    href={path(
                                                        `publications/${p.id}/grading`,
                                                    )}
                                                    className="hover:underline"
                                                >
                                                    {p.section}
                                                </Link>
                                            ) : (
                                                p.section
                                            )}
                                            {': '}
                                            {p.status === 'published'
                                                ? p.dueAt
                                                    ? formatDateTime(p.dueAt)
                                                    : t('no due date')
                                                : statusLabel[p.status]}
                                        </li>
                                    ))}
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
                                <Button variant="ghost" size="sm" asChild>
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
        </section>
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
