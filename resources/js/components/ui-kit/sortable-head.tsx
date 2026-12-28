import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { TableHead } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import type { SortState } from '@/lib/table-sort';
import { cn } from '@/lib/utils';

/** A table header that sorts its column: press for A to Z, again for Z to A. */
export function SortableHead<K extends string>({
    sortKey,
    sort,
    onSort,
    children,
    align = 'left',
    className,
}: {
    sortKey: K;
    sort: SortState<K>;
    onSort: (key: K) => void;
    children: ReactNode;
    align?: 'left' | 'right';
    className?: string;
}) {
    const t = useT();
    const active = sort.key === sortKey;
    const Icon = !active
        ? ArrowUpDown
        : sort.dir === 'asc'
          ? ArrowUp
          : ArrowDown;

    return (
        <TableHead
            aria-sort={
                active
                    ? sort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                    : 'none'
            }
            className={cn(align === 'right' && 'text-right', className)}
        >
            <button
                type="button"
                onClick={() => onSort(sortKey)}
                className={cn(
                    '-mx-1.5 inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left font-medium transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    align === 'right' && 'flex-row-reverse text-right',
                    active && 'text-foreground',
                )}
                title={
                    active && sort.dir === 'asc'
                        ? t('Sort descending')
                        : t('Sort ascending')
                }
            >
                <span>{children}</span>
                <Icon
                    aria-hidden="true"
                    className={cn(
                        'size-3.5 shrink-0',
                        !active && 'text-muted-foreground/60',
                    )}
                />
            </button>
        </TableHead>
    );
}
