/**
 * Browser uploader: sends the file in parts straight to storage through
 * presigned URLs, retries each part, and resumes an interrupted upload from
 * the parts already stored (spec P6, NFR uploads).
 */

type Part = { number: number; url: string };
type Uploaded = { number: number; etag: string };
type UploadSession = {
    id: number;
    partSize: number;
    parts: Part[];
    uploaded: Uploaded[];
};

export type UploadedFile = { id: number; name: string; size: number };

export class UploadError extends Error {}

/** The connection dropped (offline, Wi-Fi lost): choosing the file again resumes. */
export class UploadNetworkError extends UploadError {}

/** File storage has no room left: only an administrator can fix it. */
export class UploadStorageFullError extends UploadError {}

/** S3-style storage says it is out of space (507, or an error code in the XML body). */
export function storageFull(status: number, body: string): boolean {
    return (
        status === 507 ||
        /<Code>(QuotaExceeded|InsufficientStorage|StorageQuotaExceeded)<\/Code>/.test(
            body,
        )
    );
}

const RESUME_KEY = 'gibilms.uploads';

/** Byte range [start, end) of part `number` (1-based); the last part is shorter. */
export function partRange(
    number: number,
    fileSize: number,
    partSize: number,
): [number, number] {
    const start = (number - 1) * partSize;

    return [start, Math.min(start + partSize, fileSize)];
}

/** Bytes already safe in storage, from the numbers of the stored parts. */
export function storedBytes(
    parts: number[],
    fileSize: number,
    partSize: number,
): number {
    return parts.reduce((sum, n) => {
        const [start, end] = partRange(n, fileSize, partSize);

        return sum + Math.max(0, end - start);
    }, 0);
}

/** Share of the file sent, 0 to 1 (an empty file counts as done). */
export function progressOf(sentBytes: number, fileSize: number): number {
    return Math.min(1, sentBytes / Math.max(fileSize, 1));
}

export function csrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function send(url: string, init: RequestInit): Promise<Response> {
    try {
        return await fetch(url, init);
    } catch {
        throw new UploadNetworkError('network');
    }
}

async function api<T>(
    url: string,
    init: Omit<RequestInit, 'headers'> & {
        headers?: Record<string, string>;
    } = {},
): Promise<T> {
    const response = await send(url, {
        ...init,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': csrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
            ...init.headers,
        },
    });

    if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
            message?: string;
            errors?: Record<string, string[]>;
        };
        const first = body.errors ? Object.values(body.errors)[0]?.[0] : null;

        const message = first ?? body.message ?? `HTTP ${response.status}`;

        // The server words these for people (StorageUnavailable).
        throw response.status === 507
            ? new UploadStorageFullError(message)
            : new UploadError(message);
    }

    return (await response.json()) as T;
}

/** Same file chosen again (name, size, date): the key for resuming. */
export function fingerprint(file: File): string {
    return `${file.name}:${file.size}:${file.lastModified}`;
}

function readResume(): Record<string, number> {
    try {
        return JSON.parse(localStorage.getItem(RESUME_KEY) ?? '{}') as Record<
            string,
            number
        >;
    } catch {
        return {};
    }
}

function writeResume(key: string, id: number | null): void {
    try {
        const all = readResume();

        if (id === null) {
            delete all[key];
        } else {
            all[key] = id;
        }

        localStorage.setItem(RESUME_KEY, JSON.stringify(all));
    } catch {
        // Private windows: resuming just won't be available.
    }
}

/** One part, reporting bytes as they go so the bar moves inside a part too. */
function putOnce(
    url: string,
    blob: Blob,
    onBytes: (loaded: number) => void,
): Promise<string> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', url);
        xhr.upload.onprogress = (event) => onBytes(event.loaded);
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                resolve(
                    (xhr.getResponseHeader('ETag') ?? '').replaceAll('"', ''),
                );
            } else if (storageFull(xhr.status, xhr.responseText)) {
                reject(new UploadStorageFullError('storage-full'));
            } else {
                reject(new UploadError(`HTTP ${xhr.status}`));
            }
        };
        xhr.onerror = () => reject(new UploadNetworkError('network'));
        xhr.send(blob);
    });
}

async function putPart(
    url: string,
    blob: Blob,
    onBytes: (loaded: number) => void,
): Promise<string> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await putOnce(url, blob, onBytes);
        } catch (error) {
            onBytes(0);

            // Trying again will not make room.
            if (attempt >= 4 || error instanceof UploadStorageFullError) {
                throw error;
            }

            await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
        }
    }
}

export async function uploadFile(
    basePath: string,
    file: File,
    onProgress: (fraction: number) => void,
): Promise<UploadedFile> {
    const key = fingerprint(file);
    const resumeId = readResume()[key];
    let session: UploadSession | null = null;

    if (resumeId) {
        session = await api<UploadSession & { status: string }>(
            `${basePath}/uploads/${resumeId}`,
        ).catch(() => null);
    }

    session ??= await api<UploadSession>(`${basePath}/uploads`, {
        method: 'POST',
        body: JSON.stringify({
            name: file.name,
            size: file.size,
            mime: file.type || null,
        }),
    });

    writeResume(key, session.id);

    const done = new Map(session.uploaded.map((p) => [p.number, p.etag]));
    const partSize = session.partSize;
    // Bytes already stored count from the start, so a resume starts where it stopped.
    let stored = storedBytes([...done.keys()], file.size, partSize);
    const report = (inFlight: number) =>
        onProgress(progressOf(stored + inFlight, file.size));
    report(0);

    for (const part of session.parts) {
        if (done.has(part.number)) {
            continue;
        }

        const [start, end] = partRange(part.number, file.size, partSize);
        const etag = await putPart(part.url, file.slice(start, end), report);
        done.set(part.number, etag);
        stored += end - start;
        report(0);
    }

    const result = await api<UploadedFile>(
        `${basePath}/uploads/${session.id}/complete`,
        {
            method: 'POST',
            body: JSON.stringify({
                parts: [...done].map(([number, etag]) => ({ number, etag })),
            }),
        },
    );

    writeResume(key, null);

    return result;
}

/**
 * Words for a failed upload: what happened and what to do, never a bare
 * status code. `t` is the page's translator.
 */
export function uploadErrorMessage(
    error: unknown,
    t: (key: string) => string,
): string {
    if (error instanceof UploadStorageFullError) {
        return error.message === 'storage-full'
            ? t(
                  "The system's file storage is full. Contact your system administrator.",
              )
            : error.message;
    }

    if (error instanceof UploadNetworkError) {
        return t(
            'Connection lost. Choose the same file again to continue from where it stopped.',
        );
    }

    if (
        error instanceof Error &&
        error.message &&
        !/^HTTP \d+$/.test(error.message)
    ) {
        return error.message;
    }

    return t('The file could not be uploaded. Try again.');
}

/**
 * Room for every one of these files? Asked once before a batch starts, so it
 * fails as a whole instead of halfway. Throws UploadStorageFullError if not.
 */
export async function checkRoom(
    basePath: string,
    files: File[],
): Promise<void> {
    await api<{ ok: boolean }>(`${basePath}/uploads/check`, {
        method: 'POST',
        body: JSON.stringify({ sizes: files.map((f) => f.size) }),
    });
}
