import { FileText, Paperclip, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FileName } from '@/components/lms/file-name';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { formatFileSize } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useInstitutionPath } from '@/lib/institution';
import { notify } from '@/lib/notify';
import {
    checkRoom,
    fingerprint,
    uploadErrorMessage,
    uploadFile,
} from '@/lib/upload';
import type { UploadedFile } from '@/lib/upload';

type Item =
    | {
          key: string;
          name: string;
          size: number;
          status: 'uploading';
          progress: number;
      }
    | {
          key: string;
          name: string;
          size: number;
          status: 'done';
          file: UploadedFile;
      }
    | {
          key: string;
          name: string;
          size: number;
          status: 'failed';
          error: string;
          // Where it stopped, and which file it was, to resume in the same row.
          progress: number;
          fingerprint: string;
      };

/**
 * Attach files: each uploads straight to storage with a progress bar. The
 * parent only receives files that finished, so it cannot submit half-uploaded
 * work (SUB-6).
 */
/** Files not ready to save yet: a form must wait for them, not drop them. */
export type UploadPending = { uploading: number; failed: number };

export function FileUploader({
    value,
    onChange,
    onPendingChange,
    disabled,
}: {
    value: UploadedFile[];
    onChange: (files: UploadedFile[]) => void;
    onPendingChange?: (pending: UploadPending) => void;
    disabled?: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const input = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [items, setItems] = useState<Item[]>(() =>
        value.map((file) => ({
            key: `f${file.id}`,
            name: file.name,
            size: file.size,
            status: 'done',
            file,
        })),
    );

    const uploading = items.filter((i) => i.status === 'uploading').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    const report = useRef(onPendingChange);

    useEffect(() => {
        report.current = onPendingChange;
    });

    useEffect(() => {
        report.current?.({ uploading, failed });
    }, [uploading, failed]);

    const publish = (next: Item[]) => {
        setItems(next);
        onChange(next.flatMap((i) => (i.status === 'done' ? [i.file] : [])));
    };

    const start = async (files: FileList | null) => {
        if (!files || files.length === 0) {
            return;
        }

        const chosen = Array.from(files);

        if (input.current) {
            input.current.value = '';
        }

        // A batch is checked as a whole first: all of it fits, or none starts.
        if (chosen.length > 1) {
            try {
                await checkRoom(path(''), chosen);
            } catch (error) {
                const message = uploadErrorMessage(error, t);
                notify.error(t('Upload failed'), { description: message });

                return;
            }
        }

        for (const file of chosen) {
            const print = fingerprint(file);
            const key = `${file.name}-${file.size}-${Date.now()}`;

            // The same file chosen after a failure continues in its own row,
            // from where it stopped (the server keeps the stored parts).
            setItems((prev) => {
                const failed = prev.find(
                    (i) => i.status === 'failed' && i.fingerprint === print,
                );
                const next: Item = {
                    key,
                    name: file.name,
                    size: file.size,
                    status: 'uploading',
                    progress: failed?.status === 'failed' ? failed.progress : 0,
                };

                return failed
                    ? prev.map((i) => (i === failed ? next : i))
                    : [...prev, next];
            });

            uploadFile(path(''), file, (progress) =>
                setItems((prev) =>
                    prev.map((i) =>
                        i.key === key && i.status === 'uploading'
                            ? { ...i, progress }
                            : i,
                    ),
                ),
            )
                .then((uploaded) =>
                    setItems((prev) => {
                        const next = prev.map((i): Item =>
                            i.key === key
                                ? {
                                      key,
                                      name: i.name,
                                      size: i.size,
                                      status: 'done',
                                      file: uploaded,
                                  }
                                : i,
                        );
                        onChange(
                            next.flatMap((i) =>
                                i.status === 'done' ? [i.file] : [],
                            ),
                        );

                        return next;
                    }),
                )
                .catch((error: Error) => {
                    const message = uploadErrorMessage(error, t);
                    setItems((prev) =>
                        prev.map((i): Item =>
                            i.key === key
                                ? {
                                      key,
                                      name: i.name,
                                      size: i.size,
                                      status: 'failed',
                                      error: message,
                                      progress:
                                          i.status === 'uploading'
                                              ? i.progress
                                              : 0,
                                      fingerprint: print,
                                  }
                                : i,
                        ),
                    );
                    notify.error(t('Upload failed'), {
                        description: message,
                    });
                });
        }

        if (input.current) {
            input.current.value = '';
        }
    };

    return (
        <div className="space-y-3">
            {items.length > 0 && (
                <ul className="grid grid-cols-1 gap-2">
                    {items.map((item) => (
                        <li
                            key={item.key}
                            className={cn(
                                'flex min-w-0 items-center gap-3 rounded-lg border bg-card p-2 pr-2.5',
                                item.status === 'failed' &&
                                    'border-destructive/40 bg-destructive-soft',
                            )}
                        >
                            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                                <FileText
                                    aria-hidden="true"
                                    className="size-4"
                                />
                            </span>
                            <div className="min-w-0 flex-1">
                                <FileName
                                    name={item.name}
                                    className="text-sm font-medium"
                                />
                                {item.status === 'uploading' ? (
                                    <div className="mt-1 flex items-center gap-2">
                                        <Progress
                                            value={Math.round(
                                                item.progress * 100,
                                            )}
                                            className="h-1.5 flex-1"
                                            aria-label={t(
                                                'Uploaded :percent%',
                                                {
                                                    percent: Math.round(
                                                        item.progress * 100,
                                                    ),
                                                },
                                            )}
                                        />
                                        <span className="tabular text-xs text-muted-foreground">
                                            {Math.round(item.progress * 100)}%
                                        </span>
                                    </div>
                                ) : item.status === 'failed' ? (
                                    <p className="text-xs text-destructive-foreground">
                                        {item.error}
                                    </p>
                                ) : (
                                    <p className="tabular text-xs text-muted-foreground">
                                        {formatFileSize(item.size)}
                                    </p>
                                )}
                            </div>
                            {item.status !== 'uploading' && !disabled && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={t('Remove :name', {
                                        name: item.name,
                                    })}
                                    onClick={() =>
                                        publish(
                                            items.filter(
                                                (i) => i.key !== item.key,
                                            ),
                                        )
                                    }
                                >
                                    <X aria-hidden="true" className="size-4" />
                                </Button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            <input
                ref={input}
                type="file"
                multiple
                className="sr-only"
                id="file-uploader-input"
                // The drop zone below is what people press and focus.
                aria-label={t('Attach file')}
                tabIndex={-1}
                onChange={(e) => void start(e.target.files)}
                disabled={disabled}
            />
            {/* Drop zone: drag files here or press it to choose. */}
            <button
                type="button"
                disabled={disabled}
                onClick={() => input.current?.click()}
                onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    void start(e.dataTransfer.files);
                }}
                className={cn(
                    'flex w-full flex-col items-center gap-1.5 rounded-xl border-2 border-dashed border-border-strong bg-surface px-4 py-5 text-center transition-colors hover:border-primary/60 hover:bg-primary-soft/60 focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50',
                    dragging && 'border-primary bg-primary-soft',
                )}
            >
                <span className="flex size-10 items-center justify-center rounded-lg bg-card text-primary shadow-xs">
                    <Paperclip aria-hidden="true" className="size-5" />
                </span>
                <span className="text-sm font-semibold">
                    {t('Attach files')}
                </span>
                <span className="text-xs text-muted-foreground">
                    {t(
                        'Up to 100 MB per file. If the connection drops, choose the same file again to continue.',
                    )}
                </span>
            </button>
        </div>
    );
}
