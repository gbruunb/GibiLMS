import { describe, expect, test } from 'vitest';
import { shortFileName, splitFileName } from '@/components/lms/file-name';

describe('splitFileName', () => {
    test('the extension is the part after the last dot', () => {
        expect(splitFileName('report.final.pdf')).toEqual({
            base: 'report.final',
            ext: '.pdf',
        });
        expect(splitFileName('รายงาน.docx')).toEqual({
            base: 'รายงาน',
            ext: '.docx',
        });
    });

    test('no dot, a leading dot, or a long tail is not an extension', () => {
        expect(splitFileName('README')).toEqual({ base: 'README', ext: '' });
        expect(splitFileName('.env')).toEqual({ base: '.env', ext: '' });
        expect(splitFileName('v1.thisisnotanextension')).toEqual({
            base: 'v1.thisisnotanextension',
            ext: '',
        });
    });
});

describe('shortFileName', () => {
    test('a short name is left alone', () => {
        expect(shortFileName('small.pdf')).toBe('small.pdf');
    });

    test('a long name is cut in the middle and keeps its extension', () => {
        const name = `${'รายงานการทดลอง'.repeat(6)}.pdf`;
        const short = shortFileName(name, 40);

        expect(short.endsWith('....pdf')).toBe(true);
        expect(short.length).toBeLessThanOrEqual(40);
        expect(short.startsWith('รายงานการทดลอง')).toBe(true);
    });

    test('even a tiny limit keeps some of the name', () => {
        expect(shortFileName('abcdefghijklmnopqrstuvwxyz.pdf', 10)).toBe(
            'abcdefgh....pdf',
        );
    });
});
