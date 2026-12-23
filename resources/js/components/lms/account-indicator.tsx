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
            <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <CircleUserRound aria-hidden="true" className="size-4" />
                {t('Signed in as')}{' '}
                <span className="text-foreground">{email}</span>
            </p>
        );
    }

    return (
        <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg bg-status-returned-soft p-4 text-sm sm:flex-row sm:items-center"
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
