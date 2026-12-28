import { Download, ExternalLink, FileText, Link2 } from 'lucide-react';
import { FileName } from '@/components/lms/file-name';
import { formatFileSize } from '@/lib/datetime';
import type { AttachmentData } from '@/types';

/** Uploaded files and links, as rows you can open. */
export function AttachmentList({
    title,
    items,
}: {
    title?: string;
    items: AttachmentData[];
}) {
    return (
        <div className="space-y-2">
            {title && (
                <h3 className="text-sm font-semibold text-muted-foreground">
                    {title}
                </h3>
            )}
            <ul className="grid grid-cols-1 gap-2">
                {items.map((a) => {
                    const isLink = a.kind === 'link';
                    const Icon = isLink ? Link2 : FileText;
                    const body = (
                        <>
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground transition-colors group-hover:bg-primary-soft group-hover:text-primary-soft-foreground">
                                <Icon aria-hidden="true" className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                                {isLink ? (
                                    <span className="block truncate text-sm font-medium">
                                        {a.title}
                                    </span>
                                ) : (
                                    <FileName
                                        name={a.title}
                                        className="text-sm font-medium"
                                    />
                                )}
                                {a.size !== null && a.size > 0 && (
                                    <span className="tabular block text-xs text-muted-foreground">
                                        {formatFileSize(a.size)}
                                    </span>
                                )}
                            </span>
                        </>
                    );

                    return (
                        <li key={a.id} className="min-w-0">
                            {a.url ? (
                                <a
                                    href={a.url}
                                    target={isLink ? '_blank' : undefined}
                                    rel="noreferrer"
                                    className="group flex items-center gap-3 rounded-lg border bg-card p-2 pr-3 transition-colors hover:border-primary/40 hover:bg-accent/60 active:bg-accent"
                                >
                                    {body}
                                    {isLink ? (
                                        <ExternalLink
                                            aria-hidden="true"
                                            className="size-4 text-muted-foreground"
                                        />
                                    ) : (
                                        <Download
                                            aria-hidden="true"
                                            className="size-4 text-muted-foreground"
                                        />
                                    )}
                                </a>
                            ) : (
                                <p className="flex items-center gap-3 rounded-lg border bg-card p-2 pr-3">
                                    {body}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
