import { Deferred, Head, Link, router, useForm } from '@inertiajs/react';
import {
    Award,
    Bell,
    BellOff,
    CalendarCheck,
    Megaphone,
    MessagesSquare,
    Pin,
    Settings2,
    Users,
} from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import InputError from '@/components/input-error';
import { WorkItem } from '@/components/lms/work-item';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { cn } from '@/lib/utils';

type Work = {
    id: number;
    title: string;
    type: 'assignment' | 'quiz';
    module: string | null;
    status: string;
    dueAt: string | null;
    state: SubmissionState;
    late: boolean;
    missing: boolean;
};
type Announcement = {
    id: number;
    kind: 'announcement' | 'discussion';
    body: string;
    pinned: boolean;
    author: string | null;
    at: string;
};
type Props = {
    section: {
        id: number;
        name: string;
        course: { id: number; code: string; title: string };
        archived: boolean;
    };
    announcements?: Announcement[];
    work: Work[];
    muted: boolean;
    can: { staff: boolean; manageMembers: boolean; post: boolean };
};

/** Course page for one section: pinned announcements and current work first. */
export default function SectionShow({
    section,
    announcements,
    work,
    muted,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();

    return (
        <>
            <Head title={`${section.course.code} ${section.name}`} />
            <PageBody>
                <PageHeader
                    title={section.course.title}
                    description={
                        <>
                            <span className="tabular">
                                {section.course.code}
                            </span>{' '}
                            · {section.name}
                        </>
                    }
                    back={{ href: path('courses'), label: t('Courses') }}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                aria-pressed={muted}
                                onClick={() =>
                                    router.patch(
                                        path(
                                            `sections/${section.id}/notifications`,
                                        ),
                                        { muted: !muted },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                {muted ? (
                                    <BellOff aria-hidden="true" />
                                ) : (
                                    <Bell aria-hidden="true" />
                                )}
                                {muted ? t('Muted') : t('Mute this course')}
                            </Button>
                            {!can.staff && (
                                <Button variant="outline" asChild>
                                    <Link
                                        href={path(
                                            `sections/${section.id}/my-grades`,
                                        )}
                                    >
                                        <Award aria-hidden="true" />
                                        {t('My grades')}
                                    </Link>
                                </Button>
                            )}
                            {can.staff && (
                                <Button variant="outline" asChild>
                                    <Link
                                        href={path(
                                            `courses/${section.course.id}`,
                                        )}
                                    >
                                        <Settings2 aria-hidden="true" />
                                        {t('Manage course')}
                                    </Link>
                                </Button>
                            )}
                            {can.manageMembers && (
                                <Button variant="outline" asChild>
                                    <Link
                                        href={path(
                                            `sections/${section.id}/members`,
                                        )}
                                    >
                                        <Users aria-hidden="true" />
                                        {t('Members')}
                                    </Link>
                                </Button>
                            )}
                        </>
                    }
                />

                <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
                    <section aria-labelledby="work-title" className="space-y-3">
                        <h2 id="work-title" className="text-lg font-semibold">
                            {t('Classwork')}
                        </h2>
                        {work.length === 0 ? (
                            <EmptyState
                                icon={CalendarCheck}
                                title={t('No work yet')}
                                description={t(
                                    'Assignments appear here when your instructor publishes them.',
                                )}
                            />
                        ) : (
                            <ul className="divide-y rounded-lg border bg-card">
                                {work.map((w) => (
                                    <WorkItem
                                        key={w.id}
                                        href={path(
                                            can.staff
                                                ? `publications/${w.id}/grading`
                                                : `assignments/${w.id}`,
                                        )}
                                        title={w.title}
                                        quiz={w.type === 'quiz'}
                                        context={w.module ?? undefined}
                                        dueAt={w.dueAt}
                                        state={can.staff ? undefined : w.state}
                                        late={!can.staff && w.late}
                                        missing={!can.staff && w.missing}
                                    />
                                ))}
                            </ul>
                        )}
                    </section>

                    <aside className="space-y-3">
                        <h2 className="text-lg font-semibold">{t('Stream')}</h2>
                        <Deferred
                            data="announcements"
                            fallback={<ListPageSkeleton rows={2} />}
                        >
                            <Stream
                                sectionId={section.id}
                                items={announcements ?? []}
                                canPost={can.post}
                            />
                        </Deferred>
                    </aside>
                </div>
            </PageBody>
        </>
    );
}

/** Announcements and discussion are separate, and pins stay on top (P7, ANN-1). */
function Stream({
    sectionId,
    items,
    canPost,
}: {
    sectionId: number;
    items: Announcement[];
    canPost: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const form = useForm({ body: '', kind: 'announcement', pinned: false });

    const list = (kind: Announcement['kind']) => {
        const rows = items.filter((i) => i.kind === kind);

        if (rows.length === 0) {
            return (
                <p className="py-4 text-sm text-muted-foreground">
                    {kind === 'announcement'
                        ? t('No announcements yet.')
                        : t('No discussion yet.')}
                </p>
            );
        }

        return (
            <ul className="space-y-3">
                {rows.map((a) => (
                    <li
                        key={a.id}
                        className={cn(
                            'rounded-lg border bg-card p-4',
                            a.pinned && 'border-primary/40',
                        )}
                    >
                        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                            {a.pinned && (
                                <span className="inline-flex items-center gap-1 font-medium text-primary">
                                    <Pin
                                        aria-hidden="true"
                                        className="size-3.5"
                                    />
                                    {t('Pinned')}
                                </span>
                            )}
                            <span className="text-foreground">{a.author}</span>
                            <time dateTime={a.at}>{formatRelative(a.at)}</time>
                        </p>
                        <p className="mt-2 text-sm whitespace-pre-line">
                            {a.body}
                        </p>
                    </li>
                ))}
            </ul>
        );
    };

    return (
        <div className="space-y-4">
            <form
                className="space-y-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post(path(`sections/${sectionId}/announcements`), {
                        preserveScroll: true,
                        onSuccess: () => form.reset(),
                    });
                }}
            >
                <Label htmlFor="post-body" className="sr-only">
                    {t('Write a post')}
                </Label>
                <Textarea
                    id="post-body"
                    value={form.data.body}
                    onChange={(e) => form.setData('body', e.target.value)}
                    placeholder={
                        canPost
                            ? t('Write an announcement or start a discussion')
                            : t('Ask the class a question')
                    }
                    rows={3}
                />
                <InputError message={form.errors.body} />
                <div className="flex flex-wrap items-center gap-3">
                    {canPost && (
                        <>
                            <label className="flex items-center gap-2 text-sm">
                                <Switch
                                    checked={form.data.kind === 'announcement'}
                                    onCheckedChange={(v) =>
                                        form.setData(
                                            'kind',
                                            v ? 'announcement' : 'discussion',
                                        )
                                    }
                                />
                                {t('Announcement')}
                            </label>
                            {form.data.kind === 'announcement' && (
                                <label className="flex items-center gap-2 text-sm">
                                    <Switch
                                        checked={form.data.pinned}
                                        onCheckedChange={(v) =>
                                            form.setData('pinned', v)
                                        }
                                    />
                                    {t('Pin')}
                                </label>
                            )}
                        </>
                    )}
                    <Button
                        type="submit"
                        size="sm"
                        className="ml-auto"
                        disabled={
                            form.processing || form.data.body.trim() === ''
                        }
                    >
                        {t('Post')}
                    </Button>
                </div>
            </form>
            <Tabs defaultValue="announcement">
                <TabsList className="w-full">
                    <TabsTrigger value="announcement" className="flex-1">
                        <Megaphone aria-hidden="true" />
                        {t('Announcements')}
                    </TabsTrigger>
                    <TabsTrigger value="discussion" className="flex-1">
                        <MessagesSquare aria-hidden="true" />
                        {t('Discussion')}
                    </TabsTrigger>
                </TabsList>
                <TabsContent value="announcement" className="mt-3">
                    {list('announcement')}
                </TabsContent>
                <TabsContent value="discussion" className="mt-3">
                    {list('discussion')}
                </TabsContent>
            </Tabs>
        </div>
    );
}
