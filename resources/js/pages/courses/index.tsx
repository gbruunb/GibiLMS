import { Deferred, Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    ChevronDown,
    BookOpen,
    Building2,
    KeyRound,
    Plus,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui-kit/field';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { joinDialog } from '@/lib/join-dialog';
import type { EnrollmentRole } from '@/types';

type CourseCard = {
    id: number;
    code: string;
    title: string;
    role: EnrollmentRole;
    section_id: number;
    archived: boolean;
    sections: string[];
};

export default function CoursesIndex({
    courses,
    elsewhere = [],
    canCreate,
}: {
    courses?: CourseCard[];
    elsewhere?: { slug: string; name: string; courses: number }[];
    canCreate?: boolean;
}) {
    const t = useT();

    return (
        <>
            <Head title={t('Courses')} />
            <PageBody>
                <PageHeader
                    title={t('Courses')}
                    description={t(
                        'Courses you teach or study in this institution.',
                    )}
                    actions={canCreate ? <CreateCourseDialog /> : null}
                />
                {elsewhere.length > 0 && (
                    <nav
                        aria-label={t('Courses in other institutions')}
                        className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-4 py-3 text-sm shadow-xs"
                    >
                        <span className="text-muted-foreground">
                            {t('Courses in other institutions')}
                        </span>
                        {elsewhere.map((i) => (
                            <Link
                                key={i.slug}
                                href={`/u/${i.slug}/courses`}
                                className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition-colors hover:border-primary/40 hover:bg-primary-soft hover:text-primary-soft-foreground"
                            >
                                <Building2
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                {i.name}
                                <Badge variant="neutral" size="sm">
                                    {t(':count courses', { count: i.courses })}
                                </Badge>
                            </Link>
                        ))}
                    </nav>
                )}
                <Deferred
                    data="courses"
                    fallback={<ListPageSkeleton rows={3} />}
                >
                    <CourseList courses={courses ?? []} />
                </Deferred>
            </PageBody>
        </>
    );
}

function CourseList({ courses }: { courses: CourseCard[] }) {
    const t = useT();
    const path = useInstitutionPath();
    const roles = {
        instructor: { label: t('Instructor'), variant: 'default' },
        ta: { label: t('Teaching assistant'), variant: 'private' },
        student: { label: t('Student'), variant: 'neutral' },
    } as const;

    if (courses.length === 0) {
        return (
            <div className="rounded-xl border border-dashed bg-card">
                <EmptyState
                    icon={BookOpen}
                    title={t('No courses yet')}
                    description={t(
                        'Join a class with the code from your instructor, or create a course to teach with the button above.',
                    )}
                    action={
                        <Button onClick={() => joinDialog.open()}>
                            <KeyRound aria-hidden="true" />
                            {t('Join a class')}
                        </Button>
                    }
                />
            </div>
        );
    }

    const active = courses.filter((c) => !c.archived);
    const archived = courses.filter((c) => c.archived);
    const cards = (list: CourseCard[]) => (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
                <li key={c.id}>
                    <Link
                        href={
                            c.role === 'student'
                                ? path(`sections/${c.section_id}`)
                                : path(`courses/${c.id}`)
                        }
                        className="group flex h-full flex-col gap-4 rounded-xl border bg-card p-5 shadow-xs transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:translate-y-0 active:shadow-xs motion-reduce:transition-none"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <span className="tabular rounded-lg bg-primary-soft px-2.5 py-1 text-sm font-semibold text-primary-soft-foreground">
                                {c.code}
                            </span>
                            <div className="flex flex-wrap justify-end gap-1.5">
                                {c.archived && (
                                    <Badge variant="outline">
                                        {t('Archived')}
                                    </Badge>
                                )}
                                <Badge variant={roles[c.role].variant}>
                                    {roles[c.role].label}
                                </Badge>
                            </div>
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-lg font-semibold">
                                {c.title}
                            </p>
                        </div>
                        <div className="flex items-center justify-between border-t pt-3 text-sm text-muted-foreground">
                            <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <Users
                                    aria-hidden="true"
                                    className="size-4 shrink-0"
                                />
                                <span className="sr-only">{t('Sections')}</span>
                                {c.sections.map((name) => (
                                    <Badge key={name} variant="neutral">
                                        {name}
                                    </Badge>
                                ))}
                            </span>
                            <ArrowRight
                                aria-hidden="true"
                                className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                            />
                        </div>
                    </Link>
                </li>
            ))}
        </ul>
    );

    return (
        <div className="space-y-6">
            {active.length > 0 && cards(active)}
            {/* Finished courses stay reachable, out of the way. */}
            {archived.length > 0 && (
                <details className="group space-y-4">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted-foreground">
                        <ChevronDown
                            aria-hidden="true"
                            className="size-4 transition-transform group-open:rotate-180"
                        />
                        {t('Archived courses (:count)', {
                            count: archived.length,
                        })}
                    </summary>
                    <div className="mt-4">{cards(archived)}</div>
                </details>
            )}
        </div>
    );
}

function CreateCourseDialog() {
    const t = useT();
    const path = useInstitutionPath();
    const [open, setOpen] = useState(false);
    const form = useForm({ code: '', title: '', section_name: 'Sec 1' });

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <Plus aria-hidden="true" />
                    {t('New course')}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(path('courses'), {
                            onSuccess: () => setOpen(false),
                        });
                    }}
                    className="grid gap-5"
                >
                    <DialogHeader>
                        <DialogTitle>{t('New course')}</DialogTitle>
                        <DialogDescription>
                            {t(
                                'Content lives in the course; each section has its own students and due dates.',
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <Field
                        label={t('Course code')}
                        htmlFor="code"
                        error={form.errors.code}
                    >
                        <Input
                            id="code"
                            value={form.data.code}
                            onChange={(e) =>
                                form.setData('code', e.target.value)
                            }
                            required
                        />
                    </Field>
                    <Field
                        label={t('Course name')}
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
                    <Field
                        label={t('First section')}
                        htmlFor="section_name"
                        error={form.errors.section_name}
                    >
                        <Input
                            id="section_name"
                            value={form.data.section_name}
                            onChange={(e) =>
                                form.setData('section_name', e.target.value)
                            }
                            required
                        />
                    </Field>
                    <DialogFooter>
                        <Button type="submit" disabled={form.processing}>
                            {t('Create course')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
