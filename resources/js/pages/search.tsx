import { Deferred, Head, Link, router } from '@inertiajs/react';
import {
    Building2,
    Clock,
    FileText,
    FolderOpen,
    HardDrive,
    Megaphone,
    Search as SearchIcon,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/feedback/empty-state';
import { ListPageSkeleton } from '@/components/feedback/page-skeleton';
import { DueDate } from '@/components/lms/due-date';
import { FileName } from '@/components/lms/file-name';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatFileSize, formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';

type Hit = {
    id: number;
    title: string;
    context: string;
    institution: string;
    section?: string;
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
                    <div className="relative flex-1">
                        <SearchIcon
                            aria-hidden="true"
                            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground"
                        />
                        <Input
                            type="search"
                            aria-label={t('Search')}
                            value={term}
                            onChange={(e) => setTerm(e.target.value)}
                            placeholder={t('e.g. lab 3, midterm, report.pdf')}
                            className="h-12 pl-11 text-base"
                            autoFocus
                        />
                    </div>
                    <Button type="submit" size="lg" className="h-12">
                        <SearchIcon aria-hidden="true" />
                        {t('Search')}
                    </Button>
                </form>

                {q.length < 2 ? (
                    <div className="rounded-xl border border-dashed bg-card">
                        <EmptyState
                            compact
                            icon={SearchIcon}
                            title={t('Type at least 2 characters.')}
                            description={t(
                                'Searches assignments, materials, announcements and file names in all your courses.',
                            )}
                        />
                    </div>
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
            <div className="rounded-xl border border-dashed bg-card">
                <EmptyState
                    icon={SearchIcon}
                    title={t('Nothing found')}
                    description={t('Try a shorter word or part of the title.')}
                />
            </div>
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
                        {g.title}
                        <Badge variant="neutral" size="sm" className="tabular">
                            {g.items.length}
                        </Badge>
                    </h2>
                    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                        {g.items.map((hit) => (
                            <li key={hit.id}>
                                {g.key === 'files' ? (
                                    <a
                                        href={hit.url}
                                        className="block px-4 py-3 transition-colors hover:bg-accent/70 active:bg-accent"
                                    >
                                        <HitBody
                                            hit={hit}
                                            file={g.key === 'files'}
                                        />
                                    </a>
                                ) : (
                                    <Link
                                        href={hit.url}
                                        className="block px-4 py-3 transition-colors hover:bg-accent/70 active:bg-accent"
                                    >
                                        <HitBody
                                            hit={hit}
                                            file={g.key === 'files'}
                                        />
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

function HitBody({ hit, file = false }: { hit: Hit; file?: boolean }) {
    return (
        <>
            {file ? (
                <FileName name={hit.title} className="font-semibold" />
            ) : (
                <p className="font-semibold">{hit.title}</p>
            )}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{hit.context}</span>
                {hit.section && (
                    <Badge variant="neutral" size="sm">
                        {hit.section}
                    </Badge>
                )}
                {hit.institution && (
                    <span className="inline-flex items-center gap-1.5">
                        <Building2 aria-hidden="true" className="size-3.5" />
                        {hit.institution}
                    </span>
                )}
                {hit.size !== undefined && (
                    <span className="inline-flex items-center gap-1.5">
                        <HardDrive aria-hidden="true" className="size-3.5" />
                        {formatFileSize(hit.size)}
                    </span>
                )}
                {hit.at && (
                    <span className="inline-flex items-center gap-1.5">
                        <Clock aria-hidden="true" className="size-3.5" />
                        {formatRelative(hit.at)}
                    </span>
                )}
            </p>
            {hit.dueAt && <DueDate at={hit.dueAt} />}
        </>
    );
}
