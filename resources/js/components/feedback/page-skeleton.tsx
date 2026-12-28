import { Skeleton } from '@/components/ui/skeleton';
import { useT } from '@/lib/i18n';

/** Placeholder for a list page while its props load (instant visits, to-do N4). */
export function ListPageSkeleton({ rows = 5 }: { rows?: number }) {
    const t = useT();

    return (
        <div role="status" aria-label={t('Loading')} className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                    <div
                        key={index}
                        className="flex items-center gap-3 rounded-xl border bg-card p-4"
                    >
                        <Skeleton className="size-10 rounded-lg" />
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-3.5 w-16" />
                            <Skeleton className="h-6 w-10" />
                        </div>
                    </div>
                ))}
            </div>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card">
                {Array.from({ length: rows }, (_, index) => (
                    <li key={index} className="flex items-center gap-4 p-4">
                        <Skeleton className="hidden size-10 rounded-lg sm:block" />
                        <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-2/3" />
                            <Skeleton className="h-3.5 w-1/3" />
                        </div>
                        <Skeleton className="h-6 w-24" />
                    </li>
                ))}
            </ul>
        </div>
    );
}
