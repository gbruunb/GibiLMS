import { Skeleton } from '@/components/ui/skeleton';
import { useT } from '@/lib/i18n';

/** Placeholder for a list page while its props load (instant visits, to-do N4). */
export function ListPageSkeleton({ rows = 5 }: { rows?: number }) {
    const t = useT();

    return (
        <div role="status" aria-label={t('Loading')} className="space-y-6">
            <div className="space-y-2">
                <Skeleton className="h-7 w-48" />
                <Skeleton className="h-4 w-72 max-w-full" />
            </div>
            <ul className="divide-y rounded-lg border">
                {Array.from({ length: rows }, (_, index) => (
                    <li key={index} className="flex items-center gap-4 p-4">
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
