import { FileText, HardDrive, Link2 } from 'lucide-react';
import { SnapshotStatus } from '@/components/lms/snapshot-status';
import { formatFileSize } from '@/lib/datetime';
import type { AttachmentData } from '@/types';

/**
 * Files, links and Drive files. A submitted Drive file opens its PDF snapshot
 * and shows the snapshot state; staff also see if the real file changed.
 */
export function AttachmentList({
    title,
    items,
    staff = false,
}: {
    title?: string;
    items: AttachmentData[];
    staff?: boolean;
}) {
    return (
        <div className="space-y-2">
            {title && <h2 className="font-semibold">{title}</h2>}
            <ul className="divide-y rounded-lg border">
                {items.map((a) => {
                    const Icon =
                        a.kind === 'link'
                            ? Link2
                            : a.kind === 'drive'
                              ? HardDrive
                              : FileText;
                    const external = a.kind === 'link' || a.driveMode !== null;

                    return (
                        <li key={a.id} className="space-y-1 px-3 py-2.5">
                            {a.url ? (
                                <a
                                    href={a.url}
                                    target={external ? '_blank' : undefined}
                                    rel="noreferrer"
                                    className="flex items-center gap-3 text-sm hover:underline"
                                >
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-muted-foreground"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {a.title}
                                    </span>
                                    {a.size !== null && a.size > 0 && (
                                        <span className="tabular text-muted-foreground">
                                            {formatFileSize(a.size)}
                                        </span>
                                    )}
                                </a>
                            ) : (
                                <p className="flex items-center gap-3 text-sm">
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4 shrink-0 text-muted-foreground"
                                    />
                                    <span className="min-w-0 flex-1 truncate">
                                        {a.title}
                                    </span>
                                </p>
                            )}
                            {a.kind === 'drive' && a.driveMode === null && (
                                <div className="pl-7">
                                    <SnapshotStatus
                                        fileId={a.fileId}
                                        status={a.snapshot}
                                        error={a.snapshotError}
                                        driveUrl={a.driveUrl}
                                        checkNewer={staff}
                                    />
                                </div>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
