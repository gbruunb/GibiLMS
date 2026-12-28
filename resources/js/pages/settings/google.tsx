import { Head, router } from '@inertiajs/react';
import { CircleUserRound, Info, Link2, Unlink } from 'lucide-react';
import Heading from '@/components/heading';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';

type Props = {
    account: { email: string } | null;
    configured: boolean;
    hasPassword: boolean;
};

/**
 * Google sign-in. Shows exactly which Google account is connected (P5).
 */
export default function GoogleSettings({
    account,
    configured,
    hasPassword,
}: Props) {
    const t = useT();

    return (
        <>
            <Head title={t('Google account')} />
            <section className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                    <Heading
                        variant="small"
                        title={t('Google account')}
                        description={t(
                            'Sign in with Google instead of typing your password.',
                        )}
                    />
                    <Badge variant={account ? 'success' : 'neutral'} dot>
                        {account ? t('Connected') : t('Not connected')}
                    </Badge>
                </div>

                {!configured ? (
                    <Alert>
                        <Info aria-hidden="true" />
                        <AlertDescription>
                            {t('Google is not set up on this server yet.')}
                        </AlertDescription>
                    </Alert>
                ) : (
                    <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">
                        <span className="flex size-10 items-center justify-center rounded-lg bg-secondary">
                            <CircleUserRound
                                aria-hidden="true"
                                className="size-5 text-muted-foreground"
                            />
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold">
                                {account
                                    ? account.email
                                    : t('No Google account is connected.')}
                            </p>
                            {account && (
                                <p className="text-sm text-muted-foreground">
                                    {t(
                                        'Use it on the sign-in page with "Continue with Google".',
                                    )}
                                </p>
                            )}
                        </div>
                        {account && !hasPassword ? null : account ? (
                            <Button
                                variant="outline"
                                onClick={async () =>
                                    (await ask({
                                        message: t(
                                            'Disconnect Google? You will sign in with your password or passkey instead.',
                                        ),
                                        confirmLabel: t('Disconnect Google'),
                                        destructive: true,
                                    })) &&
                                    router.delete('/settings/google', {
                                        preserveScroll: true,
                                    })
                                }
                            >
                                <Unlink aria-hidden="true" />
                                {t('Disconnect Google')}
                            </Button>
                        ) : (
                            <Button asChild>
                                <a href="/settings/google/connect">
                                    <Link2 aria-hidden="true" />
                                    {t('Connect Google account')}
                                </a>
                            </Button>
                        )}
                    </div>
                )}
                {account && !hasPassword && (
                    <p className="flex gap-2 text-sm text-muted-foreground">
                        <Info
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0"
                        />
                        {t(
                            'Set a password or add a passkey first, so you can still sign in without Google.',
                        )}
                    </p>
                )}
            </section>
        </>
    );
}
