import { describe, expect, test } from 'vitest';
import { escapePlainUrls } from '@/components/markdown/plain-urls';

describe('escapePlainUrls', () => {
    test('a bare web address is escaped so it stays text', () => {
        expect(escapePlainUrls('ดูที่ https://example.com ต่อ')).toBe(
            'ดูที่ https\\://example.com ต่อ',
        );
        expect(escapePlainUrls('http://a.test')).toBe('http\\://a.test');
        expect(escapePlainUrls('www.example.org')).toBe('www\\.example.org');
        expect(escapePlainUrls('see www.example.org.')).toBe(
            'see www\\.example.org.',
        );
    });

    test('several addresses in one text are all escaped', () => {
        expect(escapePlainUrls('https://a.test and HTTPS://B.TEST')).toBe(
            'https\\://a.test and HTTPS\\://B.TEST',
        );
    });

    test('words that only contain www are left alone', () => {
        expect(escapePlainUrls('awww.nice')).toBe('awww.nice');
        expect(escapePlainUrls('mail.www.test')).toBe('mail.www.test');
    });

    test('text without addresses is unchanged, and escaping twice changes nothing more', () => {
        expect(escapePlainUrls('ไม่มีลิงก์')).toBe('ไม่มีลิงก์');
        const once = escapePlainUrls('https://a.test www.b.test');

        expect(escapePlainUrls(once)).toBe(once);
    });
});
