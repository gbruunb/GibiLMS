import { Check, CircleCheck, Copy, FileText } from 'lucide-react';
import { FileName } from '@/components/lms/file-name';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { formatDateTime, formatFileSize } from '@/lib/datetime';
import { notify } from '@/lib/notify';
import { useT } from '@/lib/i18n';

export type ReceiptFile = { name: string; size: number };

/** Proof of submission with server time, files and a reference code (SUB-3). */
export function SubmissionReceipt({
    submittedAt,
    receiptCode,
    files,
}: {
    submittedAt: string;
    receiptCode: string;
    files: ReceiptFile[];
}) {
    const t = useT();
    const [copiedText, copy] = useClipboard();
    const copied = copiedText === receiptCode;

    return (
        <section
            aria-labelledby="receipt-title"
            className="overflow-hidden rounded-xl border border-status-graded/30 bg-card shadow-xs"
        >
            <div className="flex items-center gap-3 bg-status-graded-soft px-5 py-4">
                <span className="flex size-10 items-center justify-center rounded-full bg-card text-status-graded">
                    <CircleCheck aria-hidden="true" className="size-5" />
                </span>
                <div>
                    <h3
                        id="receipt-title"
                        className="font-semibold text-status-graded"
                    >
                        {t('Submission receipt')}
                    </h3>
                    <p className="tabular text-sm text-foreground/80">
                        {formatDateTime(submittedAt)} {t('(server time)')}
                    </p>
                </div>
            </div>

            <dl className="grid gap-4 p-5 text-sm">
                <div className="grid gap-1">
                    <dt className="text-xs font-semibold text-muted-foreground">
                        {t('Reference')}
                    </dt>
                    <dd className="flex items-center gap-2">
                        <code className="tabular rounded-md bg-surface px-2 py-1 text-base font-semibold tracking-wider">
                            {receiptCode}
                        </code>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                void copy(receiptCode);
                                notify.success(t('Reference copied'));
                            }}
                        >
                            {copied ? (
                                <Check aria-hidden="true" />
                            ) : (
                                <Copy aria-hidden="true" />
                            )}
                            {copied ? t('Copied') : t('Copy reference')}
                        </Button>
                    </dd>
                </div>

                {files.length > 0 && (
                    <div className="grid gap-1.5">
                        <dt className="text-xs font-semibold text-muted-foreground">
                            {t('Files')}
                        </dt>
                        <dd>
                            <ul className="grid grid-cols-1 gap-1.5">
                                {files.map((file) => (
                                    <li
                                        key={file.name}
                                        className="flex min-w-0 items-center gap-2 rounded-lg bg-surface px-2.5 py-2"
                                    >
                                        <FileText
                                            aria-hidden="true"
                                            className="size-4 shrink-0 text-muted-foreground"
                                        />
                                        <FileName
                                            name={file.name}
                                            className="flex-1"
                                        />
                                        <span className="tabular shrink-0 text-muted-foreground">
                                            {formatFileSize(file.size)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </dd>
                    </div>
                )}
            </dl>
        </section>
    );
}
