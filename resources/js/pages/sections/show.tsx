import { Deferred, Head, Link, router } from '@inertiajs/react';
import {
    Award,
    Bell,
    BellOff,
    BookOpen,
    CalendarCheck,
    ChevronRight,
    Layers,
    Megaphone,
    MessagesSquare,
    Pin,
    Settings2,
    Users,
} from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { StreamFeed, useStreamUnread } from '@/components/stream/stream-panel';
import type {
    Kind,
    Stream,
    StreamPost,
} from '@/components/stream/stream-panel';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useState } from 'react';
import { WorkItem } from '@/components/lms/work-item';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader, Section } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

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
    moduleId: number | null;
};
type MaterialRow = {
    id: number;
    title: string;
    moduleId: number | null;
    published: boolean;
    attachments: number;
    updatedAt: string;
};
type Tab = 'work' | Kind;

type Props = {
    section: {
        id: number;
        name: string;
        course: { id: number; code: string; title: string };
        archived: boolean;
    };
    stream?: Stream;
    work: Work[];
    modules: { id: number; title: string }[];
    materials: MaterialRow[];
    muted: boolean;
    can: { staff: boolean; manageMembers: boolean; post: boolean };
};

/** Course page for one section: pinned announcements and current work first. */
export default function SectionShow({
    section,
    stream,
    work,
    modules: units,
    materials,
    muted,
    can,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();
    const modules = groupByModule(units, work, materials);
    // ?tab=discussion (or announcement) opens that tab, e.g. from a notification.
    const [tab, setTab] = useState<Tab>(() => {
        const asked = new URLSearchParams(window.location.search).get('tab');

        return asked === 'announcement' || asked === 'discussion'
            ? asked
            : 'work';
    });
    const unread = useStreamUnread(
        section.id,
        stream,
        tab === 'work' ? null : tab,
    );

    return (
        <>
            <Head title={`${section.course.code} ${section.name}`} />
            <PageBody>
                <PageHeader
                    back={{ href: path('courses'), label: t('Courses') }}
                    eyebrow={
                        <>
                            <Badge className="tabular">
                                {section.course.code}
                            </Badge>
                            <Badge variant="neutral">
                                <Users aria-hidden="true" />
                                {section.name}
                            </Badge>
                            {section.archived && (
                                <Badge variant="outline">{t('Archived')}</Badge>
                            )}
                        </>
                    }
                    title={section.course.title}
                    actions={
                        <>
                            <Button
                                variant="ghost"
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
                            {can.staff ? (
                                <Button asChild>
                                    <Link
                                        href={path(
                                            `courses/${section.course.id}`,
                                        )}
                                    >
                                        <Settings2 aria-hidden="true" />
                                        {t('Manage course')}
                                    </Link>
                                </Button>
                            ) : (
                                <Button asChild>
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
                        </>
                    }
                />

                <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
                    <TabsList className="w-full sm:mx-auto sm:w-fit">
                        <TabsTrigger
                            value="work"
                            className="flex-1 gap-1.5 sm:flex-none"
                        >
                            <CalendarCheck aria-hidden="true" />
                            {t('Classwork')}
                        </TabsTrigger>
                        {(
                            [
                                ['announcement', Megaphone, t('Announcements')],
                                ['discussion', MessagesSquare, t('Discussion')],
                            ] as const
                        ).map(([kind, Icon, label]) => (
                            <TabsTrigger
                                key={kind}
                                value={kind}
                                className="flex-1 gap-1.5 sm:flex-none"
                            >
                                <Icon aria-hidden="true" />
                                {label}
                                {unread[kind] > 0 && (
                                    <span className="tabular rounded-full bg-primary px-1.5 text-[11px] leading-4 font-semibold text-primary-foreground">
                                        {unread[kind]}
                                        <span className="sr-only">
                                            {t('new')}
                                        </span>
                                    </span>
                                )}
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <TabsContent value="work" className="mt-6 space-y-8">
                        <Deferred data="stream" fallback={<></>}>
                            <PinnedAnnouncements items={stream?.items ?? []} />
                        </Deferred>
                        <Section
                            id="work-title"
                            title={t('Classwork')}
                            action={
                                work.length + materials.length > 0 && (
                                    <Badge
                                        variant="neutral"
                                        className="tabular"
                                    >
                                        {t(':count items', {
                                            count:
                                                work.length + materials.length,
                                        })}
                                    </Badge>
                                )
                            }
                        >
                            {work.length === 0 && materials.length === 0 ? (
                                <div className="rounded-xl border border-dashed bg-card">
                                    <EmptyState
                                        icon={CalendarCheck}
                                        title={t('No work yet')}
                                        description={t(
                                            'Materials and assignments appear here when your instructor publishes them.',
                                        )}
                                    />
                                </div>
                            ) : (
                                <div className="space-y-5">
                                    {modules.map((g) => (
                                        <div key={g.key} className="space-y-2">
                                            {modules.length > 1 && (
                                                <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                                                    <Layers
                                                        aria-hidden="true"
                                                        className="size-4"
                                                    />
                                                    {g.name ??
                                                        t('Not in a unit')}
                                                </h3>
                                            )}
                                            <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                                {g.materials.map((m) => (
                                                    <MaterialItem
                                                        key={`m${m.id}`}
                                                        material={m}
                                                        staff={can.staff}
                                                    />
                                                ))}
                                                {g.work.map((w) => (
                                                    <WorkItem
                                                        key={w.id}
                                                        href={path(
                                                            can.staff
                                                                ? `publications/${w.id}/grading`
                                                                : `assignments/${w.id}`,
                                                        )}
                                                        title={w.title}
                                                        quiz={w.type === 'quiz'}
                                                        dueAt={w.dueAt}
                                                        state={
                                                            can.staff
                                                                ? undefined
                                                                : w.state
                                                        }
                                                        late={
                                                            !can.staff && w.late
                                                        }
                                                        missing={
                                                            !can.staff &&
                                                            w.missing
                                                        }
                                                    />
                                                ))}
                                            </ul>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Section>
                    </TabsContent>

                    {(['announcement', 'discussion'] as const).map((kind) => (
                        // Posts read best in a column, not the full page width.
                        <TabsContent
                            key={kind}
                            value={kind}
                            className="mx-auto mt-6 w-full max-w-3xl"
                        >
                            <Deferred
                                data="stream"
                                fallback={<Skeleton className="h-40 w-full" />}
                            >
                                <StreamFeed
                                    sectionId={section.id}
                                    stream={
                                        stream ?? {
                                            items: [],
                                            unread: {
                                                announcement: 0,
                                                discussion: 0,
                                            },
                                            limit: 0,
                                            more: {
                                                announcement: false,
                                                discussion: false,
                                            },
                                        }
                                    }
                                    kind={kind}
                                    canPost={can.post}
                                    canModerate={can.staff}
                                    onPosted={setTab}
                                />
                            </Deferred>
                        </TabsContent>
                    ))}
                </Tabs>
            </PageBody>
        </>
    );
}

type Group = {
    key: string;
    name: string | null;
    materials: MaterialRow[];
    work: Work[];
};

/** Units in the course's order, then what is in no unit; empty ones are left out. */
function groupByModule(
    units: { id: number; title: string }[],
    work: Work[],
    materials: MaterialRow[],
): Group[] {
    return [
        ...units.map((u) => ({
            key: `u${u.id}`,
            name: u.title,
            materials: materials.filter((m) => m.moduleId === u.id),
            work: work.filter((w) => w.moduleId === u.id),
        })),
        {
            key: 'none',
            name: null,
            materials: materials.filter((m) => m.moduleId === null),
            work: work.filter((w) => w.moduleId === null),
        },
    ].filter((g) => g.materials.length > 0 || g.work.length > 0);
}

/** A material in the classwork list: something to read, not to hand in. */
function MaterialItem({
    material,
    staff,
}: {
    material: MaterialRow;
    staff: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();

    return (
        <li>
            <Link
                href={path(`materials/${material.id}`)}
                className="group flex items-center gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-accent/70 active:bg-accent sm:gap-4"
            >
                <span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground sm:flex">
                    <BookOpen aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-semibold">{material.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral" size="sm">
                            {t('Material')}
                        </Badge>
                        {staff && !material.published && (
                            <Badge variant="warning" size="sm">
                                {t('Draft')}
                            </Badge>
                        )}
                        {material.attachments > 0 && (
                            <Badge
                                variant="outline"
                                size="sm"
                                className="tabular"
                            >
                                {t(':count files and links', {
                                    count: material.attachments,
                                })}
                            </Badge>
                        )}
                    </div>
                </div>
                <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
            </Link>
        </li>
    );
}

/** Pinned announcements sit above the work, where they are seen first (P7). */
function PinnedAnnouncements({ items }: { items: StreamPost[] }) {
    const t = useT();
    const pinned = items.filter((a) => a.pinned && a.kind === 'announcement');

    if (pinned.length === 0) {
        return null;
    }

    return (
        <div className="space-y-3">
            {pinned.map((a) => (
                <article
                    key={a.id}
                    className="flex gap-3 rounded-xl border border-primary/25 bg-primary-soft p-4"
                >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
                        <Megaphone aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 space-y-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm">
                            <Badge variant="solid" size="sm">
                                <Pin aria-hidden="true" />
                                {t('Pinned')}
                            </Badge>
                            <span className="font-semibold">{a.author}</span>
                            <time
                                dateTime={a.at}
                                className="text-muted-foreground"
                            >
                                {formatRelative(a.at)}
                            </time>
                        </p>
                        <div
                            className="markdown"
                            // Server-rendered, escaped Markdown.
                            dangerouslySetInnerHTML={{ __html: a.html }}
                        />
                    </div>
                </article>
            ))}
        </div>
    );
}
