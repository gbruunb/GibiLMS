import { Check, Copy, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useClipboard } from '@/hooks/use-clipboard';
import { formatDateTime, formatFileSize } from '@/lib/datetime';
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
            className="rounded-lg border bg-card p-5"
        >
            <h3 id="receipt-title" className="text-base font-semibold">
                {t('Submission receipt')}
            </h3>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted-foreground">{t('Submitted at')}</dt>
                <dd className="tabular font-medium">
                    {formatDateTime(submittedAt)} {t('(server time)')}
                </dd>

                <dt className="text-muted-foreground">{t('Reference')}</dt>
                <dd className="flex items-center gap-2">
                    <code className="tabular font-medium">{receiptCode}</code>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => void copy(receiptCode)}
                        aria-label={copied ? t('Copied') : t('Copy reference')}
                    >
                        {copied ? (
                            <Check aria-hidden="true" className="size-4" />
                        ) : (
                            <Copy aria-hidden="true" className="size-4" />
                        )}
                    </Button>
                </dd>

                <dt className="text-muted-foreground">{t('Files')}</dt>
                <dd>
                    <ul className="space-y-1.5">
                        {files.map((file) => (
                            <li
                                key={file.name}
                                className="flex items-center gap-2"
                            >
                                <FileText
                                    aria-hidden="true"
                                    className="size-4 text-muted-foreground"
                                />
                                <span className="min-w-0 truncate">
                                    {file.name}
                                </span>
                                <span className="tabular shrink-0 text-muted-foreground">
                                    {formatFileSize(file.size)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </dd>
            </dl>
        </section>
    );
}
