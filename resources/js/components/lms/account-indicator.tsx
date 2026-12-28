import { CircleUserRound, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

/**
 * Shows which account is in use, and explains a mismatch with the account the
 * course expects, with a way to switch (AUTH-2, P5).
 */
export function AccountIndicator({
    email,
    expectedEmail,
    onSwitch,
}: {
    email: string;
    expectedEmail?: string;
    onSwitch?: () => void;
}) {
    const t = useT();
    const mismatch = expectedEmail !== undefined && expectedEmail !== email;

    if (!mismatch) {
        return (
            <p className="flex min-w-0 items-center gap-2 rounded-lg bg-surface px-3 py-2 text-sm text-muted-foreground">
                <CircleUserRound
                    aria-hidden="true"
                    className="size-4 shrink-0"
                />
                <span className="shrink-0">{t('Signed in as')}</span>
                <span className="truncate font-semibold text-foreground">
                    {email}
                </span>
            </p>
        );
    }

    return (
        <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-status-returned/30 bg-status-returned-soft p-4 text-sm sm:flex-row sm:items-center"
        >
            <TriangleAlert
                aria-hidden="true"
                className="size-5 shrink-0 text-status-returned"
            />
            <p className="flex-1">
                {t('You are signed in as :current, but this needs :expected.', {
                    current: email,
                    expected: expectedEmail ?? '',
                })}
            </p>
            {onSwitch && (
                <Button size="sm" variant="outline" onClick={onSwitch}>
                    {t('Switch account')}
                </Button>
            )}
        </div>
    );
}
