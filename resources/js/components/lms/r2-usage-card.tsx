import { router } from '@inertiajs/react';
import { HardDrive, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export type R2Usage = {
    configured: boolean;
    ok: boolean;
    error: string | null;
    measuredAt: string | null;
    resetsAt: string;
    stopAtPercent: number;
    storage: {
        used: number;
        limit: number;
        cloudflare: number | null;
        files: number;
    };
    classA: { used: number | null; limit: number };
    classB: { used: number | null; limit: number };
};

const count = (n: number) => n.toLocaleString('th-TH');

/** Decimal units, as Cloudflare states the free tier ("10 GB"). */
function decimalSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let value = bytes;
    let unit = 0;

    while (value >= 1000 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }

    return `${value.toLocaleString('th-TH', { maximumFractionDigits: unit >= 3 ? 2 : 0 })} ${units[unit]}`;
}

/**
 * R2 free tier on the platform page: storage and requests this month against
 * the limit where uploads and downloads stop (we never pay for storage).
 */
export function R2UsageCard({ usage }: { usage: R2Usage }) {
    const t = useT();
    const percents = [
        usage.storage.used / usage.storage.limit,
        usage.classA.used === null ? 0 : usage.classA.used / usage.classA.limit,
        usage.classB.used === null ? 0 : usage.classB.used / usage.classB.limit,
    ].map((p) => p * 100);
    const worst = Math.max(...percents);
    const status =
        worst >= usage.stopAtPercent
            ? { label: t('Full: uploads stopped'), variant: 'danger' as const }
            : worst >= 80
              ? { label: t('Nearly full'), variant: 'warning' as const }
              : { label: t('Normal'), variant: 'success' as const };

    return (
        <section
            aria-labelledby="r2-title"
            className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                    id="r2-title"
                    className="flex items-center gap-2 font-semibold"
                >
                    <HardDrive aria-hidden="true" className="size-4" />
                    {t('File storage (R2 free tier)')}
                </h2>
                <Badge variant={status.variant}>{status.label}</Badge>
            </div>

            <p className="text-sm text-muted-foreground">
                {t(
                    'Uploads stop at :percent% of the free tier, and downloads stop when read requests reach it, so the system never goes past what is free.',
                    { percent: usage.stopAtPercent },
                )}
            </p>

            {!usage.configured && (
                <p
                    role="note"
                    className="rounded-lg bg-status-returned-soft px-4 py-3 text-sm"
                >
                    {t(
                        'Cloudflare is not connected yet: storage comes from the files in this system only, and requests are not counted. Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (permission: Account Analytics Read).',
                    )}
                </p>
            )}
            {usage.configured && !usage.ok && (
                <p
                    role="note"
                    className="rounded-lg bg-destructive-soft px-4 py-3 text-sm"
                >
                    {t(
                        'Could not read usage from Cloudflare: :reason. Storage below comes from the files in this system only.',
                        { reason: usage.error ?? '-' },
                    )}
                </p>
            )}

            <dl className="grid gap-4 sm:grid-cols-3">
                <Meter
                    label={t('Storage')}
                    used={decimalSize(usage.storage.used)}
                    limit={decimalSize(usage.storage.limit)}
                    percent={percents[0]}
                    stopAt={usage.stopAtPercent}
                />
                <Meter
                    label={t('Write requests (Class A)')}
                    used={
                        usage.classA.used === null
                            ? null
                            : count(usage.classA.used)
                    }
                    limit={count(usage.classA.limit)}
                    percent={percents[1]}
                    stopAt={usage.stopAtPercent}
                />
                <Meter
                    label={t('Read requests (Class B)')}
                    used={
                        usage.classB.used === null
                            ? null
                            : count(usage.classB.used)
                    }
                    limit={count(usage.classB.limit)}
                    percent={percents[2]}
                    stopAt={usage.stopAtPercent}
                />
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                    <span>
                        {t('Requests reset :date', {
                            date: formatDateTime(usage.resetsAt),
                        })}
                    </span>
                    {usage.measuredAt && (
                        <span>
                            {t('Checked :date', {
                                date: formatDateTime(usage.measuredAt),
                            })}
                        </span>
                    )}
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                        router.post(
                            '/platform/storage/refresh',
                            {},
                            { preserveScroll: true },
                        )
                    }
                >
                    <RefreshCw aria-hidden="true" />
                    {t('Check again')}
                </Button>
            </div>
        </section>
    );
}

function Meter({
    label,
    used,
    limit,
    percent,
    stopAt,
}: {
    label: string;
    used: string | null;
    limit: string;
    percent: number;
    stopAt: number;
}) {
    const t = useT();
    const shown = Math.min(100, Math.max(0, percent));

    return (
        <div className="space-y-2 rounded-lg bg-surface p-3">
            <dt className="text-sm font-medium">{label}</dt>
            <dd className="space-y-2">
                {used === null ? (
                    <p className="text-sm text-muted-foreground">
                        {t('Not counted')}
                    </p>
                ) : (
                    <>
                        <p className="tabular text-sm">
                            <span className="text-lg font-semibold">
                                {used}
                            </span>
                            <span className="text-muted-foreground">
                                {' '}
                                / {limit}
                            </span>
                        </p>
                        <div
                            role="meter"
                            aria-label={label}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(shown)}
                            className="h-2 overflow-hidden rounded-full bg-secondary"
                        >
                            <div
                                className={cn(
                                    'h-full rounded-full bg-primary',
                                    percent >= 80 && 'bg-status-returned',
                                    percent >= stopAt && 'bg-destructive',
                                )}
                                style={{ width: `${shown}%` }}
                            />
                        </div>
                        <p className="tabular text-xs text-muted-foreground">
                            {t(':percent% of the free tier', {
                                percent: shown.toFixed(1),
                            })}
                        </p>
                    </>
                )}
            </dd>
        </div>
    );
}
