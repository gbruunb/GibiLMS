import {
    CircleAlert,
    ExternalLink,
    LoaderCircle,
    RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

/**
 * State of a submitted Drive file: the PDF snapshot is being made, made, or
 * failed; and for staff, whether the real file changed after submitting.
 */
export function SnapshotStatus({
    fileId,
    status,
    error,
    driveUrl,
    checkNewer = false,
}: {
    fileId: number | null;
    status: string | null;
    error?: string | null;
    driveUrl?: string | null;
    checkNewer?: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [newer, setNewer] = useState(false);

    useEffect(() => {
        if (!checkNewer || !fileId) return;
        let cancelled = false;

        fetch(path(`files/${fileId}/drive-status`), {
            credentials: 'same-origin',
            headers: { Accept: 'application/json' },
        })
            .then((r) => (r.ok ? r.json() : null))
            .then((body: { newer?: boolean } | null) => {
                if (!cancelled) setNewer(Boolean(body?.newer));
            })
            .catch(() => undefined);

        return () => {
            cancelled = true;
        };
    }, [checkNewer, fileId, path]);

    return (
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {status === 'pending' && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <LoaderCircle
                        aria-hidden="true"
                        className="size-3.5 motion-safe:animate-spin"
                    />
                    {t('Making PDF snapshot')}
                </span>
            )}
            {status === 'failed' && (
                <span
                    className="inline-flex items-center gap-1 text-status-missing"
                    title={error ?? undefined}
                >
                    <CircleAlert aria-hidden="true" className="size-3.5" />
                    {t('Snapshot failed; the work still counts as submitted')}
                </span>
            )}
            {newer && (
                <span className="inline-flex items-center gap-1 text-status-returned">
                    <RefreshCw aria-hidden="true" className="size-3.5" />
                    {t('The real file was edited after submitting')}
                </span>
            )}
            {driveUrl && (
                <a
                    href={driveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                    <ExternalLink aria-hidden="true" className="size-3.5" />
                    {t('Open in Google Drive')}
                </a>
            )}
        </span>
    );
}
