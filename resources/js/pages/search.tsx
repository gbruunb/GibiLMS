import { Deferred, Head, Link, router } from '@inertiajs/react';
import {
    FileText,
    FolderOpen,
    Megaphone,
    Search as SearchIcon,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import { DueDate } from '@/components/lms/due-date';
import { PageBody, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatFileSize, formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';

type Hit = {
    id: number;
    title: string;
    context: string;
    url: string;
    dueAt?: string | null;
    at?: string;
    size?: number;
    type?: string;
};
type Results = {
    assignments: Hit[];
    materials: Hit[];
    announcements: Hit[];
    files: Hit[];
};

/** Search across every course you can see, grouped by kind (SRCH-1, P2). */
export default function Search({
    q,
    results,
}: {
    q: string;
    results?: Results | null;
}) {
    const t = useT();
    const [term, setTerm] = useState(q);

    return (
        <>
            <Head title={t('Search')} />
            <PageBody>
                <PageHeader
                    title={t('Search')}
                    description={t(
                        'Assignments, materials, announcements and file names in all your courses.',
                    )}
                />
                <form
                    role="search"
                    className="flex max-w-xl gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        router.get(
                            '/search',
                            { q: term },
                            { preserveState: true },
                        );
                    }}
                >
                    <Input
                        type="search"
                        aria-label={t('Search')}
                        value={term}
                        onChange={(e) => setTerm(e.target.value)}
                        placeholder={t('e.g. lab 3, midterm, report.pdf')}
                        autoFocus
                    />
                    <Button type="submit">
                        <SearchIcon aria-hidden="true" />
                        {t('Search')}
                    </Button>
                </form>

                {q.length < 2 ? (
                    <p className="text-sm text-muted-foreground">
                        {t('Type at least 2 characters.')}
                    </p>
                ) : (
                    <Deferred
                        data="results"
                        fallback={<ListPageSkeleton rows={3} />}
                    >
                        {results ? <ResultGroups results={results} /> : <></>}
                    </Deferred>
                )}
            </PageBody>
        </>
    );
}

function ResultGroups({ results }: { results: Results }) {
    const t = useT();
    const total =
        results.assignments.length +
        results.materials.length +
        results.announcements.length +
        results.files.length;

    if (total === 0) {
        return (
            <EmptyState
                icon={SearchIcon}
                title={t('Nothing found')}
                description={t('Try a shorter word or part of the title.')}
            />
        );
    }

    const groups = [
        {
            key: 'assignments',
            title: t('Assignments'),
            icon: FileText,
            items: results.assignments,
        },
        {
            key: 'files',
            title: t('Files'),
            icon: FolderOpen,
            items: results.files,
        },
        {
            key: 'materials',
            title: t('Materials'),
            icon: FolderOpen,
            items: results.materials,
        },
        {
            key: 'announcements',
            title: t('Announcements'),
            icon: Megaphone,
            items: results.announcements,
        },
    ].filter((g) => g.items.length > 0);

    return (
        <div className="space-y-8">
            {groups.map((g) => (
                <section
                    key={g.key}
                    aria-labelledby={`g-${g.key}`}
                    className="space-y-2"
                >
                    <h2
                        id={`g-${g.key}`}
                        className="flex items-center gap-2 font-semibold"
                    >
                        <g.icon
                            aria-hidden="true"
                            className="size-4 text-muted-foreground"
                        />
                        {g.title}{' '}
                        <span className="tabular text-muted-foreground">
                            {g.items.length}
                        </span>
                    </h2>
                    <ul className="divide-y rounded-lg border bg-card">
                        {g.items.map((hit) => (
                            <li key={hit.id}>
                                {g.key === 'files' ? (
                                    <a
                                        href={hit.url}
                                        className="block px-4 py-3 hover:bg-accent"
                                    >
                                        <HitBody hit={hit} />
                                    </a>
                                ) : (
                                    <Link
                                        href={hit.url}
                                        className="block px-4 py-3 hover:bg-accent"
                                    >
                                        <HitBody hit={hit} />
                                    </Link>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}

function HitBody({ hit }: { hit: Hit }) {
    return (
        <>
            <p className="font-medium">{hit.title}</p>
            <p className="text-sm text-muted-foreground">
                {hit.context}
                {hit.size !== undefined && ` · ${formatFileSize(hit.size)}`}
                {hit.at && ` · ${formatRelative(hit.at)}`}
            </p>
            {hit.dueAt && <DueDate at={hit.dueAt} />}
        </>
    );
}
