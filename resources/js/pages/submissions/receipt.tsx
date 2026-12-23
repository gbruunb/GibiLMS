import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CircleCheck, Printer } from 'lucide-react';
import { SubmissionReceipt } from '@/components/lms/submission-receipt';
import { PageBody } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import type { AttachmentData } from '@/types';

type Props = {
    version: {
        id: number;
        number: number;
        submittedAt: string;
        receiptCode: string;
        text: string | null;
        attachments: AttachmentData[];
    };
    assignment: { title: string; course: string; url: string };
    student: string;
};

/** Receipt: time, files and reference number (SUB-3). Printable. */
export default function Receipt({ version, assignment, student }: Props) {
    const t = useT();

    return (
        <>
            <Head title={t('Receipt :code', { code: version.receiptCode })} />
            <PageBody>
                <div className="max-w-2xl space-y-6">
                    <div className="flex items-start gap-3">
                        <CircleCheck
                            aria-hidden="true"
                            className="mt-1 size-7 text-status-graded"
                        />
                        <div>
                            <h1 className="text-2xl font-semibold">
                                {t('Submitted')}
                            </h1>
                            <p className="text-muted-foreground">
                                {assignment.title} · {assignment.course}
                            </p>
                            <p className="text-sm text-muted-foreground">
                                {t(':name, version :n', {
                                    name: student,
                                    n: version.number,
                                })}
                            </p>
                        </div>
                    </div>
                    <SubmissionReceipt
                        submittedAt={version.submittedAt}
                        receiptCode={version.receiptCode}
                        files={version.attachments
                            .filter((a) => a.kind !== 'link')
                            .map((a) => ({ name: a.title, size: a.size ?? 0 }))}
                    />
                    <div className="flex flex-wrap gap-3 print:hidden">
                        <Button variant="outline" asChild>
                            <Link href={assignment.url}>
                                <ArrowLeft aria-hidden="true" />
                                {t('Back to the assignment')}
                            </Link>
                        </Button>
                        <Button variant="ghost" onClick={() => window.print()}>
                            <Printer aria-hidden="true" />
                            {t('Print')}
                        </Button>
                    </div>
                </div>
            </PageBody>
        </>
    );
}
