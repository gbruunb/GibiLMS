import { FileText, Paperclip, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { formatFileSize } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notify } from '@/lib/notify';
import { uploadFile } from '@/lib/upload';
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
      };

/**
 * Attach files: each uploads straight to storage with a progress bar. The
 * parent only receives files that finished, so it cannot submit half-uploaded
 * work (SUB-6).
 */
export function FileUploader({
    value,
    onChange,
    disabled,
}: {
    value: UploadedFile[];
    onChange: (files: UploadedFile[]) => void;
    disabled?: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const input = useRef<HTMLInputElement>(null);
    const [items, setItems] = useState<Item[]>(() =>
        value.map((file) => ({
            key: `f${file.id}`,
            name: file.name,
            size: file.size,
            status: 'done',
            file,
        })),
    );

    const publish = (next: Item[]) => {
        setItems(next);
        onChange(next.flatMap((i) => (i.status === 'done' ? [i.file] : [])));
    };

    const start = (files: FileList | null) => {
        if (!files) {
            return;
        }

        for (const file of Array.from(files)) {
            const key = `${file.name}-${file.size}-${Date.now()}`;

            setItems((prev) => [
                ...prev,
                {
                    key,
                    name: file.name,
                    size: file.size,
                    status: 'uploading',
                    progress: 0,
                },
            ]);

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
                    setItems((prev) =>
                        prev.map((i): Item =>
                            i.key === key
                                ? {
                                      key,
                                      name: i.name,
                                      size: i.size,
                                      status: 'failed',
                                      error: error.message,
                                  }
                                : i,
                        ),
                    );
                    notify.error(t('Upload failed'), {
                        description: error.message,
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
                <ul className="divide-y rounded-lg border">
                    {items.map((item) => (
                        <li
                            key={item.key}
                            className="flex items-center gap-3 px-3 py-2.5"
                        >
                            <FileText
                                aria-hidden="true"
                                className="size-4 shrink-0 text-muted-foreground"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm">{item.name}</p>
                                {item.status === 'uploading' && (
                                    <Progress
                                        value={Math.round(item.progress * 100)}
                                        className="mt-1.5 h-1.5"
                                        aria-label={t('Uploaded :percent%', {
                                            percent: Math.round(
                                                item.progress * 100,
                                            ),
                                        })}
                                    />
                                )}
                                {item.status === 'failed' && (
                                    <p className="text-sm text-status-missing">
                                        {item.error}
                                    </p>
                                )}
                            </div>
                            <span className="tabular shrink-0 text-sm text-muted-foreground">
                                {formatFileSize(item.size)}
                            </span>
                            {item.status !== 'uploading' && !disabled && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-7"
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
                onChange={(e) => start(e.target.files)}
                disabled={disabled}
            />
            <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={() => input.current?.click()}
            >
                <Paperclip aria-hidden="true" />
                {t('Attach files')}
            </Button>
            <p className="text-sm text-muted-foreground">
                {t(
                    'Up to 100 MB per file. If the connection drops, choose the same file again to continue.',
                )}
            </p>
        </div>
    );
}
