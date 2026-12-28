import { useRemember } from '@inertiajs/react';
import { useMemo } from 'react';

export type SortDir = 'asc' | 'desc';
export type SortState<K extends string> = { key: K; dir: SortDir };
export type SortValue = string | number | null | undefined;

const collator = new Intl.Collator(['th', 'en'], {
    numeric: true,
    sensitivity: 'base',
});

/**
 * Rows in order of one column, ascending or descending. Empty values stay at
 * the bottom both ways. Without a column the rows come back as they were.
 */
export function sortRows<Row>(
    rows: Row[],
    value: ((row: Row) => SortValue) | undefined,
    dir: SortDir,
): Row[] {
    if (!value) {
        return rows;
    }

    const sign = dir === 'asc' ? 1 : -1;

    return [...rows].sort((x, y) => {
        const a = value(x);
        const b = value(y);
        const aEmpty = a === null || a === undefined || a === '';
        const bEmpty = b === null || b === undefined || b === '';

        if (aEmpty || bEmpty) {
            return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
        }

        return compare(a, b) * sign;
    });
}

/** Thai and English text compare as people read them; numbers by value. */
function compare(a: SortValue, b: SortValue): number {
    if (typeof a === 'number' && typeof b === 'number') {
        return a - b;
    }

    return collator.compare(String(a), String(b));
}

/**
 * Sorting for a table whose headers can be pressed: the first press sorts
 * ascending, the next descending. Empty values stay at the bottom both ways.
 * The choice survives going into a row and pressing back (Inertia remember).
 */
export function useTableSort<Row, K extends string>(
    rows: Row[],
    columns: Record<K, (row: Row) => SortValue>,
    initial: SortState<NoInfer<K>>,
    rememberKey: string,
) {
    const [sort, setSort] = useRemember<SortState<K>>(initial, rememberKey);

    const sorted = useMemo(
        () => sortRows(rows, columns[sort.key], sort.dir),
        // columns is a fresh object each render; its functions read the same fields.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [rows, sort],
    );

    const toggle = (key: K) =>
        setSort((now) =>
            now.key === key
                ? { key, dir: now.dir === 'asc' ? 'desc' : 'asc' }
                : { key, dir: 'asc' },
        );

    return { sorted, sort, toggle };
}

/** Case and spacing do not matter; every word must appear in one of the fields. */
export function matchesSearch(
    query: string,
    ...fields: Array<string | null | undefined>
): boolean {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

    if (words.length === 0) {
        return true;
    }

    const haystack = fields.filter(Boolean).join(' ').toLowerCase();

    return words.every((w) => haystack.includes(w));
}
