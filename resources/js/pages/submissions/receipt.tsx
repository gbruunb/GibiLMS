import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CircleCheck, Printer } from 'lucide-react';
import { SubmissionReceipt } from '@/components/lms/submission-receipt';
import { PageBody } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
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
            <PageBody width="narrow">
                <div className="space-y-6">
                    <div className="space-y-2">
                        <Badge variant="success" size="lg">
                            <CircleCheck aria-hidden="true" />
                            {t('Submitted')}
                        </Badge>
                        <h1 className="text-2xl font-semibold sm:text-3xl">
                            {assignment.title}
                        </h1>
                        <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
                            <span>{assignment.course}</span>
                            <Badge variant="neutral" size="sm">
                                {t(':name, version :n', {
                                    name: student,
                                    n: version.number,
                                })}
                            </Badge>
                        </p>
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
