import { Deferred, Head, Link, useForm } from '@inertiajs/react';
import { BookOpen, Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import InputError from '@/components/input-error';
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
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import type { SectionSummary } from '@/types';

export default function CoursesIndex({
    sections,
    canCreate,
}: {
    sections?: SectionSummary[];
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
                <Deferred
                    data="sections"
                    fallback={<ListPageSkeleton rows={3} />}
                >
                    <SectionList sections={sections ?? []} />
                </Deferred>
            </PageBody>
        </>
    );
}

function SectionList({ sections }: { sections: SectionSummary[] }) {
    const t = useT();
    const path = useInstitutionPath();
    const roles = {
        instructor: t('Instructor'),
        ta: t('Teaching assistant'),
        student: t('Student'),
    };

    if (sections.length === 0) {
        return (
            <EmptyState
                icon={BookOpen}
                title={t('No courses yet')}
                description={t(
                    'Join a class with the code from your instructor.',
                )}
                action={
                    <Button variant="outline" asChild>
                        <Link href="/join">{t('Join a class')}</Link>
                    </Button>
                }
            />
        );
    }

    return (
        <ul className="divide-y rounded-lg border bg-card">
            {sections.map((s) => (
                <li key={s.id}>
                    <Link
                        href={
                            s.role === 'student'
                                ? path(`sections/${s.id}`)
                                : path(`courses/${s.course.id}`)
                        }
                        className="flex items-center gap-4 px-4 py-3.5 hover:bg-accent"
                    >
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">
                                <span className="tabular text-muted-foreground">
                                    {s.course.code}
                                </span>{' '}
                                {s.course.title}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {s.name}
                            </p>
                        </div>
                        {s.archived && (
                            <Badge variant="outline">{t('Archived')}</Badge>
                        )}
                        {s.role && (
                            <Badge variant="secondary">{roles[s.role]}</Badge>
                        )}
                    </Link>
                </li>
            ))}
        </ul>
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
                    className="space-y-5"
                >
                    <DialogHeader>
                        <DialogTitle>{t('New course')}</DialogTitle>
                        <DialogDescription>
                            {t(
                                'Content lives in the course; each section has its own students and due dates.',
                            )}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="code">{t('Course code')}</Label>
                        <Input
                            id="code"
                            value={form.data.code}
                            onChange={(e) =>
                                form.setData('code', e.target.value)
                            }
                            required
                        />
                        <InputError message={form.errors.code} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="title">{t('Course name')}</Label>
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
                        <Label htmlFor="section_name">
                            {t('First section')}
                        </Label>
                        <Input
                            id="section_name"
                            value={form.data.section_name}
                            onChange={(e) =>
                                form.setData('section_name', e.target.value)
                            }
                            required
                        />
                        <InputError message={form.errors.section_name} />
                    </div>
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
