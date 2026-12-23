import { Deferred, Head, Link } from '@inertiajs/react';
import { CheckCheck, ClipboardCheck, Inbox } from 'lucide-react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import { WorkItem } from '@/components/lms/work-item';
import type { SubmissionState } from '@/components/lms/submission-status';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DueDate } from '@/components/lms/due-date';
import { formatPoints } from '@/lib/format';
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

/**
 * Home: everything due, from every course and institution (TODO-1, TEN-8),
 * plus work waiting to be graded for teaching staff (TODO-2).
 */
export default function MyWork({
    items,
    toReview,
}: {
    items?: Item[];
    toReview?: Review[];
}) {
    const t = useT();

    return (
        <>
            <Head title={t('My work')} />
            <PageBody>
                <PageHeader
                    title={t('My work')}
                    description={t(
                        'Everything due across all your courses, nearest due date first.',
                    )}
                />

                <Deferred
                    data={['items', 'toReview']}
                    fallback={<ListPageSkeleton rows={4} />}
                >
                    <MyWorkContent
                        items={items ?? []}
                        toReview={toReview ?? []}
                    />
                </Deferred>
            </PageBody>
        </>
    );
}

function MyWorkContent({
    items,
    toReview,
}: {
    items: Item[];
    toReview: Review[];
}) {
    const t = useT();
    const multiInstitution =
        new Set(items.map((i) => i.institution.id)).size > 1;
    const groups = {
        todo: items.filter((i) => i.group === 'todo'),
        submitted: items.filter((i) => i.group === 'submitted'),
        done: items.filter((i) => i.group === 'done'),
    };

    return (
        <div className="space-y-10">
            {toReview.length > 0 && (
                <section aria-labelledby="review-title" className="space-y-3">
                    <h2 id="review-title" className="text-lg font-semibold">
                        {t('Waiting for your grading')}
                    </h2>
                    <ul className="divide-y rounded-lg border bg-card">
                        {toReview.map((r) => (
                            <li key={r.assignmentSectionId}>
                                <Link
                                    href={r.url}
                                    className="flex items-center gap-4 px-4 py-3.5 hover:bg-accent"
                                >
                                    <ClipboardCheck
                                        aria-hidden="true"
                                        className="size-5 text-muted-foreground"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-medium">
                                            {r.title}
                                        </p>
                                        <p className="truncate text-sm text-muted-foreground">
                                            {r.course}
                                        </p>
                                        {r.dueAt && <DueDate at={r.dueAt} />}
                                    </div>
                                    <Badge
                                        variant="secondary"
                                        className="tabular"
                                    >
                                        {t(':count to grade', {
                                            count: r.waiting,
                                        })}
                                    </Badge>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {(items.length > 0 || toReview.length === 0) && (
                <Tabs defaultValue="todo">
                    <TabsList>
                        <TabsTrigger value="todo">
                            {t('To do')}{' '}
                            <span className="tabular ml-1 text-muted-foreground">
                                {groups.todo.length}
                            </span>
                        </TabsTrigger>
                        <TabsTrigger value="submitted">
                            {t('Submitted')}{' '}
                            <span className="tabular ml-1 text-muted-foreground">
                                {groups.submitted.length}
                            </span>
                        </TabsTrigger>
                        <TabsTrigger value="done">
                            {t('Graded')}{' '}
                            <span className="tabular ml-1 text-muted-foreground">
                                {groups.done.length}
                            </span>
                        </TabsTrigger>
                    </TabsList>
                    {(['todo', 'submitted', 'done'] as const).map((group) => (
                        <TabsContent key={group} value={group} className="mt-4">
                            {groups[group].length === 0 ? (
                                <EmptyState
                                    icon={group === 'todo' ? CheckCheck : Inbox}
                                    title={
                                        group === 'todo'
                                            ? t('Nothing to do right now')
                                            : t('Nothing here yet')
                                    }
                                    description={
                                        group === 'todo'
                                            ? t(
                                                  'New work from every course appears here as soon as it is published.',
                                              )
                                            : undefined
                                    }
                                />
                            ) : (
                                <ul className="divide-y rounded-lg border bg-card">
                                    {groups[group].map((item) => (
                                        <WorkItem
                                            key={item.assignmentSectionId}
                                            href={item.url}
                                            title={item.title}
                                            quiz={item.type === 'quiz'}
                                            context={
                                                multiInstitution
                                                    ? `${item.course} · ${item.institution.name}`
                                                    : item.course
                                            }
                                            dueAt={item.dueAt}
                                            state={item.state}
                                            late={item.late}
                                            missing={item.missing}
                                            trailing={
                                                item.releasedPoints !== null ? (
                                                    <span className="tabular text-sm font-medium">
                                                        {formatPoints(
                                                            item.releasedPoints,
                                                        )}{' '}
                                                        /{' '}
                                                        {formatPoints(
                                                            item.maxPoints,
                                                        )}
                                                    </span>
                                                ) : null
                                            }
                                        />
                                    ))}
                                </ul>
                            )}
                        </TabsContent>
                    ))}
                </Tabs>
            )}
        </div>
    );
}
