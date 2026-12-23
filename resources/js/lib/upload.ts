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

const RESUME_KEY = 'gibilms.uploads';

function csrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function api<T>(
    url: string,
    init: Omit<RequestInit, 'headers'> & {
        headers?: Record<string, string>;
    } = {},
): Promise<T> {
    const response = await fetch(url, {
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

        throw new UploadError(
            first ?? body.message ?? `HTTP ${response.status}`,
        );
    }

    return (await response.json()) as T;
}

function fingerprint(file: File): string {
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

async function putPart(url: string, blob: Blob): Promise<string> {
    for (let attempt = 1; ; attempt++) {
        try {
            const response = await fetch(url, { method: 'PUT', body: blob });

            if (!response.ok) {
                throw new UploadError(`HTTP ${response.status}`);
            }

            return (response.headers.get('ETag') ?? '').replaceAll('"', '');
        } catch (error) {
            if (attempt >= 4) {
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
    onProgress(done.size / session.parts.length);

    for (const part of session.parts) {
        if (done.has(part.number)) {
            continue;
        }

        const start = (part.number - 1) * session.partSize;
        const etag = await putPart(
            part.url,
            file.slice(start, start + session.partSize),
        );
        done.set(part.number, etag);
        onProgress(done.size / session.parts.length);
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
