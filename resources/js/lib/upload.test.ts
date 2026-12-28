import { describe, expect, test } from 'vitest';
import {
    partRange,
    progressOf,
    storageFull,
    storedBytes,
    UploadError,
    uploadErrorMessage,
    UploadNetworkError,
    UploadStorageFullError,
} from '@/lib/upload';

const MB = 1024 * 1024;
const PART = 8 * MB;

describe('parts', () => {
    test('a file is cut into 8 MB parts and the last one is shorter', () => {
        const size = 20 * MB;

        expect(partRange(1, size, PART)).toEqual([0, 8 * MB]);
        expect(partRange(2, size, PART)).toEqual([8 * MB, 16 * MB]);
        expect(partRange(3, size, PART)).toEqual([16 * MB, 20 * MB]);
    });

    test('a file smaller than one part is a single part', () => {
        expect(partRange(1, 13, PART)).toEqual([0, 13]);
    });

    test('bytes already stored count every finished part at its real size', () => {
        const size = 20 * MB;

        expect(storedBytes([], size, PART)).toBe(0);
        expect(storedBytes([1, 2], size, PART)).toBe(16 * MB);
        // The last, shorter part counts only its own 4 MB.
        expect(storedBytes([3], size, PART)).toBe(4 * MB);
        expect(storedBytes([1, 2, 3], size, PART)).toBe(size);
    });
});

describe('progress', () => {
    test('progress follows the bytes sent, so a resume starts where it stopped', () => {
        const size = 40 * MB;
        const resumedFrom = storedBytes([1, 2], size, PART);

        expect(progressOf(resumedFrom, size)).toBe(0.4);
        expect(progressOf(resumedFrom + 4 * MB, size)).toBe(0.5);
    });

    test('progress never goes past 1, and an empty file is done', () => {
        expect(progressOf(50, 40)).toBe(1);
        expect(progressOf(0, 0)).toBe(0);
    });
});

describe('storage full', () => {
    test('507, or a quota error code in the XML body, means full', () => {
        expect(storageFull(507, '')).toBe(true);
        expect(
            storageFull(403, '<Error><Code>QuotaExceeded</Code></Error>'),
        ).toBe(true);
        expect(
            storageFull(500, '<Error><Code>InsufficientStorage</Code></Error>'),
        ).toBe(true);
    });

    test('other errors are not full', () => {
        expect(
            storageFull(403, '<Error><Code>AccessDenied</Code></Error>'),
        ).toBe(false);
        expect(storageFull(500, '')).toBe(false);
    });
});

describe('uploadErrorMessage', () => {
    const t = (key: string) => `[${key}]`;

    test('full storage from R2 asks to contact the administrator', () => {
        expect(
            uploadErrorMessage(new UploadStorageFullError('storage-full'), t),
        ).toBe(
            "[The system's file storage is full. Contact your system administrator.]",
        );
    });

    test('full storage from the server keeps the server wording', () => {
        expect(
            uploadErrorMessage(
                new UploadStorageFullError('พื้นที่เก็บไฟล์ของระบบเต็ม'),
                t,
            ),
        ).toBe('พื้นที่เก็บไฟล์ของระบบเต็ม');
    });

    test('a lost connection says to choose the same file again', () => {
        expect(uploadErrorMessage(new UploadNetworkError('network'), t)).toBe(
            '[Connection lost. Choose the same file again to continue from where it stopped.]',
        );
    });

    test('a message from the server is shown as it is', () => {
        expect(uploadErrorMessage(new UploadError('ไฟล์ใหญ่เกิน 100 MB'), t)).toBe(
            'ไฟล์ใหญ่เกิน 100 MB',
        );
    });

    test('a bare status code or an unknown error never reaches the person', () => {
        const generic = '[The file could not be uploaded. Try again.]';

        expect(uploadErrorMessage(new UploadError('HTTP 403'), t)).toBe(
            generic,
        );
        expect(uploadErrorMessage(new Error(''), t)).toBe(generic);
        expect(uploadErrorMessage('boom', t)).toBe(generic);
    });
});
