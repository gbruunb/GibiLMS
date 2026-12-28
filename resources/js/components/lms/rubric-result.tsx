import { Badge } from '@/components/ui/badge';
import { formatPoints } from '@/lib/format';
import { useT } from '@/lib/i18n';

export type RubricRow = {
    title: string;
    description: string | null;
    max: string;
    points: string;
    level: string | null;
    comment: string | null;
};

/** The released score per rubric criterion, with the level and the grader's note. */
export function RubricResult({
    rows,
    id = 'rubric-result-title',
}: {
    rows: RubricRow[];
    /** Unique per page when several breakdowns are shown. */
    id?: string;
}) {
    const t = useT();

    return (
        <section aria-labelledby={id} className="space-y-2">
            <h3 id={id} className="text-sm font-semibold text-muted-foreground">
                {t('Score by rubric')}
            </h3>
            <ul className="divide-y rounded-lg border">
                {rows.map((row, i) => {
                    const ratio =
                        Number(row.max) > 0
                            ? Number(row.points) / Number(row.max)
                            : 0;

                    return (
                        <li key={i} className="space-y-1.5 p-3">
                            <div className="flex items-start justify-between gap-3">
                                <p className="min-w-0 text-sm font-medium">
                                    {row.title}
                                </p>
                                <p className="tabular shrink-0 text-sm">
                                    <span className="font-semibold">
                                        {formatPoints(row.points)}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {' '}
                                        / {formatPoints(row.max)}
                                    </span>
                                </p>
                            </div>
                            <div
                                aria-hidden="true"
                                className="h-1.5 overflow-hidden rounded-full bg-secondary"
                            >
                                <div
                                    className="h-full rounded-full bg-status-graded"
                                    style={{
                                        width: `${Math.min(100, Math.max(0, ratio * 100))}%`,
                                    }}
                                />
                            </div>
                            {row.level && (
                                <Badge variant="neutral" size="sm">
                                    {row.level}
                                </Badge>
                            )}
                            {row.comment && (
                                <p className="text-sm whitespace-pre-line text-muted-foreground">
                                    {row.comment}
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
