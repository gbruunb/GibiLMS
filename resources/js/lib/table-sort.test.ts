import { describe, expect, test } from 'vitest';
import { matchesSearch, sortRows } from '@/lib/table-sort';

type Row = { name: string; score: number | null; at: string | null };

const rows: Row[] = [
    { name: 'สมชาย', score: 8, at: '2026-12-27T10:00:00Z' },
    { name: 'กนกนุช', score: null, at: null },
    { name: 'Alex', score: 10, at: '2026-12-26T10:00:00Z' },
    { name: 'ขวัญตา', score: 2, at: '2026-12-28T10:00:00Z' },
];
const names = (list: Row[]) => list.map((r) => r.name);

describe('sortRows', () => {
    test('Thai names sort in Thai order, ascending and descending', () => {
        const thai = rows.filter((r) => r.name !== 'Alex');

        expect(names(sortRows(thai, (r) => r.name, 'asc'))).toEqual([
            'กนกนุช',
            'ขวัญตา',
            'สมชาย',
        ]);
        expect(names(sortRows(thai, (r) => r.name, 'desc'))).toEqual([
            'สมชาย',
            'ขวัญตา',
            'กนกนุช',
        ]);
    });

    test('numbers sort by value, not as text', () => {
        const list = [{ n: 10 }, { n: 9 }, { n: 100 }];

        expect(sortRows(list, (r) => r.n, 'asc').map((r) => r.n)).toEqual([
            9, 10, 100,
        ]);
    });

    test('empty values stay at the bottom both ways', () => {
        expect(names(sortRows(rows, (r) => r.score, 'asc')).at(-1)).toBe(
            'กนกนุช',
        );
        expect(names(sortRows(rows, (r) => r.score, 'desc')).at(-1)).toBe(
            'กนกนุช',
        );
        expect(names(sortRows(rows, (r) => r.at, 'desc'))).toEqual([
            'ขวัญตา',
            'สมชาย',
            'Alex',
            'กนกนุช',
        ]);
    });

    test('without a column the rows keep their order, and the input is not changed', () => {
        const before = names(rows);

        expect(sortRows(rows, undefined, 'asc')).toBe(rows);
        sortRows(rows, (r) => r.name, 'asc');
        expect(names(rows)).toEqual(before);
    });
});

describe('matchesSearch', () => {
    test('every word must appear in one of the fields, ignoring case and spacing', () => {
        expect(
            matchesSearch(
                '  ธนพร   student1 ',
                'ธนพร กมลานันท์',
                'student1@gibilms.test',
            ),
        ).toBe(true);
        expect(matchesSearch('STUDENT1@', null, 'student1@gibilms.test')).toBe(
            true,
        );
        expect(matchesSearch('ธนพร zzz', 'ธนพร กมลานันท์')).toBe(false);
    });

    test('an empty search matches everyone', () => {
        expect(matchesSearch('   ', 'anyone')).toBe(true);
        expect(matchesSearch('', undefined, null)).toBe(true);
    });
});
