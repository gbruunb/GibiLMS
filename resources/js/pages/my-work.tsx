import { Deferred, Head, Link, usePage } from '@inertiajs/react';
import {
    AlarmClock,
    Award,
    CheckCheck,
    ChevronRight,
    ClipboardCheck,
    Inbox,
    KeyRound,
    ListTodo,
    School,
} from 'lucide-react';
import { useEffect } from 'react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import { DueDate } from '@/components/lms/due-date';
import { WorkItem } from '@/components/lms/work-item';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader, Section } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatCard } from '@/components/ui-kit/stat-card';
import { formatPoints } from '@/lib/format';
import { joinDialog } from '@/lib/join-dialog';
import { useT } from '@/lib/i18n';

type Item = {
    assignmentSectionId: number;
    title: string;
    type: 'assignment' | 'quiz';
    course: string;
    institution: { id: number; slug: string; name: string };
    dueAt: string | null;
    state: SubmissionState;
    late: boolean;
    missing: boolean;
    releasedPoints: string | null;
    maxPoints: string | null;
    group: 'todo' | 'submitted' | 'done';
    url: string;
};

type Review = {
    assignmentSectionId: number;
    title: string;
    course: string;
    institution: string;
    waiting: number;
    dueAt: string | null;
    url: string;
};

const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Home: everything due, from every course and institution (TODO-1, TEN-8),
 * plus work waiting to be graded for teaching staff (TODO-2). Accounts with no
 * class yet get one clear next step: join a class (AUTH-03 feedback).
 */
export default function MyWork({
    items,
    toReview,
}: {
    items?: Item[];
    toReview?: Review[];
}) {
    const t = useT();
    const { auth, memberships } = usePage().props;
    const noClass = memberships.length === 0 && !auth.user.is_platform_admin;

    // /join and QR links land here with ?join=CODE (or ?join=1) to open the dialog.
    useEffect(() => {
        const param = new URLSearchParams(window.location.search).get('join');

        if (param !== null) {
            joinDialog.open(param === '1' ? '' : param);
            window.history.replaceState(
                window.history.state,
                '',
                window.location.pathname,
            );
        }
    }, []);

    return (
        <>
            <Head title={t('My work')} />
            <PageBody>
                <PageHeader
                    eyebrow={t('Hello, :name', { name: auth.user.first_name })}
                    title={t('My work')}
                    description={t(
                        'Everything due across all your courses, nearest due date first.',
                    )}
                    actions={
                        !noClass && (
                            <Button
                                variant="outline"
                                onClick={() => joinDialog.open()}
                            >
                                <KeyRound aria-hidden="true" />
                                {t('Join a class')}
                            </Button>
                        )
                    }
                />

                {noClass ? (
                    <NoClassYet />
                ) : (
                    <Deferred
                        data={['items', 'toReview']}
                        fallback={<ListPageSkeleton rows={4} />}
                    >
                        <MyWorkContent
                            items={items ?? []}
                            toReview={toReview ?? []}
                        />
                    </Deferred>
                )}
            </PageBody>
        </>
    );
}

function NoClassYet() {
    const t = useT();

    return (
        <div className="grid gap-6 rounded-2xl border bg-card p-6 shadow-xs sm:p-10 md:grid-cols-[auto_1fr] md:items-center">
            <span className="flex size-16 items-center justify-center rounded-2xl bg-primary-soft text-primary-soft-foreground">
                <School aria-hidden="true" className="size-8" />
            </span>
            <div className="space-y-4">
                <div className="space-y-1.5">
                    <h2 className="text-xl font-semibold">
                        {t('You are not in a class yet')}
                    </h2>
                    <p className="max-w-xl text-muted-foreground">
                        {t(
                            'Ask your instructor for the class code, or scan the QR code in class. If you were invited by email, open the link in that email.',
                        )}
                    </p>
                </div>
                <Button size="lg" onClick={() => joinDialog.open()}>
                    <KeyRound aria-hidden="true" />
                    {t('Join a class with a code')}
                </Button>
            </div>
        </div>
    );
}

function bucket(
    item: Item,
    now: number,
): 'overdue' | 'week' | 'later' | 'none' {
    if (!item.dueAt) {
        return 'none';
    }

    const due = new Date(item.dueAt).getTime();

    if (due < now) {
        return 'overdue';
    }

    return due - now <= WEEK ? 'week' : 'later';
}

function MyWorkContent({
    items,
    toReview,
}: {
    items: Item[];
    toReview: Review[];
}) {
    const t = useT();
    const now = Date.now();
    const multiInstitution =
        new Set(items.map((i) => i.institution.id)).size > 1;
    const groups = {
        todo: items.filter((i) => i.group === 'todo'),
        submitted: items.filter((i) => i.group === 'submitted'),
        done: items.filter((i) => i.group === 'done'),
    };
    const overdue = groups.todo.filter((i) => bucket(i, now) === 'overdue');
    const thisWeek = groups.todo.filter((i) => bucket(i, now) === 'week');
    const waiting = toReview.reduce((sum, r) => sum + r.waiting, 0);
    const isStudent = items.length > 0 || toReview.length === 0;

    const renderItem = (item: Item) => (
        <WorkItem
            key={item.assignmentSectionId}
            href={item.url}
            title={item.title}
            quiz={item.type === 'quiz'}
            context={item.course}
            badge={
                multiInstitution ? (
                    <Badge variant="neutral" size="sm">
                        {item.institution.name}
                    </Badge>
                ) : undefined
            }
            dueAt={item.dueAt}
            state={item.state}
            late={item.late}
            missing={item.missing}
            trailing={
                item.releasedPoints !== null ? (
                    <span className="tabular text-sm font-semibold">
                        {formatPoints(item.releasedPoints)} /{' '}
                        {formatPoints(item.maxPoints)}
                    </span>
                ) : null
            }
        />
    );

    const todoBuckets = [
        { key: 'overdue', label: t('Past due'), items: overdue },
        { key: 'week', label: t('Due within 7 days'), items: thisWeek },
        {
            key: 'later',
            label: t('Later'),
            items: groups.todo.filter((i) => bucket(i, now) === 'later'),
        },
        {
            key: 'none',
            label: t('No due date'),
            items: groups.todo.filter((i) => bucket(i, now) === 'none'),
        },
    ].filter((b) => b.items.length > 0);

    return (
        <div className="space-y-8">
            {/* What needs attention, scanned first (docs/ux-review.md). */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {toReview.length > 0 && (
                    <StatCard
                        label={t('To grade')}
                        value={waiting}
                        icon={ClipboardCheck}
                        tone="primary"
                    />
                )}
                {isStudent && (
                    <>
                        <StatCard
                            label={t('To do')}
                            value={groups.todo.length}
                            icon={ListTodo}
                            tone="primary"
                        />
                        <StatCard
                            label={t('Past due')}
                            value={overdue.length}
                            icon={AlarmClock}
                            tone={overdue.length > 0 ? 'danger' : 'neutral'}
                        />
                        <StatCard
                            label={t('Due within 7 days')}
                            value={thisWeek.length}
                            icon={CheckCheck}
                            tone={thisWeek.length > 0 ? 'warning' : 'neutral'}
                        />
                        <StatCard
                            label={t('Graded')}
                            value={groups.done.length}
                            icon={Award}
                            tone="success"
                        />
                    </>
                )}
            </div>

            {toReview.length > 0 && (
                <Section
                    id="review-title"
                    title={t('Waiting for your grading')}
                    description={t('Most waiting first.')}
                >
                    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                        {toReview.map((r) => (
                            <li key={r.assignmentSectionId}>
                                <Link
                                    href={r.url}
                                    className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-accent/70 active:bg-accent"
                                >
                                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                                        <ClipboardCheck
                                            aria-hidden="true"
                                            className="size-5"
                                        />
                                    </span>
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <p className="truncate font-semibold">
                                            {r.title}
                                        </p>
                                        <p className="truncate text-sm text-muted-foreground">
                                            {r.course}
                                        </p>
                                        {r.dueAt && <DueDate at={r.dueAt} />}
                                    </div>
                                    <Badge variant="solid" className="tabular">
                                        {t(':count to grade', {
                                            count: r.waiting,
                                        })}
                                    </Badge>
                                    <ChevronRight
                                        aria-hidden="true"
                                        className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                                    />
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}

            {isStudent && (
                <Tabs defaultValue="todo" className="gap-4">
                    <TabsList>
                        {(
                            [
                                ['todo', t('To do')],
                                ['submitted', t('Submitted')],
                                ['done', t('Graded')],
                            ] as const
                        ).map(([value, label]) => (
                            <TabsTrigger key={value} value={value}>
                                {label}
                                <Badge
                                    variant="neutral"
                                    size="sm"
                                    className="tabular"
                                >
                                    {groups[value].length}
                                </Badge>
                            </TabsTrigger>
                        ))}
                    </TabsList>

                    <TabsContent value="todo" className="space-y-6">
                        {todoBuckets.length === 0 ? (
                            <EmptyCard
                                icon={CheckCheck}
                                title={t('Nothing to do right now')}
                                description={t(
                                    'New work from every course appears here as soon as it is published.',
                                )}
                            />
                        ) : (
                            todoBuckets.map((b) => (
                                <div key={b.key} className="space-y-2">
                                    <h3 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                                        {b.label}
                                        <Badge
                                            variant={
                                                b.key === 'overdue'
                                                    ? 'danger'
                                                    : 'neutral'
                                            }
                                            size="sm"
                                            className="tabular"
                                        >
                                            {b.items.length}
                                        </Badge>
                                    </h3>
                                    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                        {b.items.map(renderItem)}
                                    </ul>
                                </div>
                            ))
                        )}
                    </TabsContent>

                    {(['submitted', 'done'] as const).map((group) => (
                        <TabsContent key={group} value={group}>
                            {groups[group].length === 0 ? (
                                <EmptyCard
                                    icon={Inbox}
                                    title={t('Nothing here yet')}
                                />
                            ) : (
                                <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                    {groups[group].map(renderItem)}
                                </ul>
                            )}
                        </TabsContent>
                    ))}
                </Tabs>
            )}
        </div>
    );
}

function EmptyCard(props: React.ComponentProps<typeof EmptyState>) {
    return (
        <div className="rounded-xl border border-dashed bg-card">
            <EmptyState {...props} />
        </div>
    );
}
