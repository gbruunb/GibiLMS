import { Head } from '@inertiajs/react';
import { PageBody, PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { SubmissionStatus } from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';

type Props = {
    section: {
        id: number;
        name: string;
        course: { id: number; code: string; title: string };
    };
    assignments: {
        id: number;
        title: string;
        maxPoints: string | null;
        categoryId: number | null;
    }[];
    row: {
        items: Record<
            number,
            {
                state: SubmissionState;
                missing: boolean;
                released: string | null;
            } | null
        >;
        percent: string | null;
        letter: string | null;
    } | null;
    categories: {
        id: number;
        name: string;
        weight: string;
        drop_lowest: number;
    }[];
    scale: { letter: string; min_percent: string }[];
    countMissingAsZero: boolean;
};

/** Released grades and how the total is worked out (spec screen "คะแนนของฉัน"). */
export default function MyGrades({
    section,
    assignments,
    row,
    categories,
    countMissingAsZero,
}: Props) {
    const t = useT();
    const path = useInstitutionPath();

    return (
        <>
            <Head title={t('My grades')} />
            <PageBody>
                <PageHeader
                    title={t('My grades')}
                    eyebrow={
                        <>
                            <Badge className="tabular">
                                {section.course.code}
                            </Badge>
                            <span className="truncate">
                                {section.course.title}
                            </span>
                            <Badge variant="neutral" size="sm">
                                {section.name}
                            </Badge>
                        </>
                    }
                    back={{
                        href: path(`sections/${section.id}`),
                        label: section.course.title,
                    }}
                />

                <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
                    <p>
                        <span className="text-sm text-muted-foreground">
                            {t('Total so far')}
                        </span>{' '}
                        <span className="tabular ml-2 text-2xl font-semibold">
                            {row?.percent !== null && row?.percent !== undefined
                                ? `${row.percent}%`
                                : '-'}
                        </span>
                    </p>
                    {row?.letter && (
                        <p>
                            <span className="text-sm text-muted-foreground">
                                {t('Grade')}
                            </span>{' '}
                            <span className="ml-2 text-2xl font-semibold">
                                {row.letter}
                            </span>
                        </p>
                    )}
                </div>

                <section
                    aria-labelledby="how-title"
                    className="max-w-prose space-y-2 text-sm"
                >
                    <h2 id="how-title" className="font-semibold">
                        {t('How the total is worked out')}
                    </h2>
                    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                        {categories.length > 0 ? (
                            categories.map((c) => (
                                <li key={c.id}>
                                    {t(':name counts :weight% of the total', {
                                        name: c.name,
                                        weight: Number(c.weight),
                                    })}
                                    {c.drop_lowest > 0
                                        ? ` ${t('(lowest :count dropped)', { count: c.drop_lowest })}`
                                        : ''}
                                </li>
                            ))
                        ) : (
                            <li>
                                {t('Points earned divided by points possible.')}
                            </li>
                        )}
                        <li>
                            {t(
                                'Only released grades count. Excused work is left out.',
                            )}
                        </li>
                        <li>
                            {countMissingAsZero
                                ? t('Missing work counts as 0.')
                                : t(
                                      'Missing work is left out until your instructor decides.',
                                  )}
                        </li>
                    </ul>
                </section>

                <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>{t('Assignment')}</TableHead>
                                <TableHead>{t('Status')}</TableHead>
                                <TableHead className="text-right">
                                    {t('Score')}
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {assignments.map((a) => {
                                const cell = row?.items[a.id];

                                return cell ? (
                                    <TableRow key={a.id}>
                                        <TableCell className="font-medium">
                                            {a.title}
                                        </TableCell>
                                        <TableCell>
                                            <SubmissionStatus
                                                state={cell.state}
                                            />
                                        </TableCell>
                                        <TableCell className="tabular text-right">
                                            {cell.released !== null
                                                ? `${formatPoints(cell.released)} / ${formatPoints(a.maxPoints)}`
                                                : '-'}
                                        </TableCell>
                                    </TableRow>
                                ) : null;
                            })}
                        </TableBody>
                    </Table>
                </div>
            </PageBody>
        </>
    );
}
