import { Head, router, usePage } from '@inertiajs/react';
import { HardDrive, Link2, Unlink } from 'lucide-react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/datetime';
import { useT } from '@/lib/i18n';

type Props = {
    account: {
        email: string;
        drive: boolean;
        revoked: boolean;
        connectedAt: string | null;
    } | null;
    configured: boolean;
    hasPassword: boolean;
};

/**
 * Google sign-in and Drive, each with its own consent (spec). Shows exactly
 * which Google account is in use (P5).
 */
export default function GoogleSettings({
    account,
    configured,
    hasPassword,
}: Props) {
    const t = useT();
    const { errors } = usePage().props as { errors?: Record<string, string> };

    return (
        <>
            <Head title={t('Google account')} />
            <div className="space-y-8">
                <Heading
                    variant="small"
                    title={t('Google account')}
                    description={t(
                        'Sign in with Google and attach Google Drive files. You can always upload files from your device instead.',
                    )}
                />
                {!configured && (
                    <p className="rounded-lg bg-muted p-4 text-sm">
                        {t('Google is not set up on this server yet.')}
                    </p>
                )}
                <InputError message={errors?.google} />

                <section className="space-y-3">
                    <h3 className="font-medium">{t('Sign-in')}</h3>
                    {account ? (
                        <p className="text-sm">
                            {t('Connected Google account: :email', {
                                email: account.email,
                            })}
                        </p>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            {t('No Google account is connected.')}
                        </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                        {!account && configured && (
                            <Button variant="outline" asChild>
                                <a href="/settings/google/connect">
                                    <Link2 aria-hidden="true" />
                                    {t('Connect Google account')}
                                </a>
                            </Button>
                        )}
                        {account && (
                            <Button
                                variant="outline"
                                disabled={!hasPassword}
                                onClick={() =>
                                    window.confirm(
                                        t(
                                            'Disconnect Google? Snapshots already submitted stay available.',
                                        ),
                                    ) && router.delete('/settings/google')
                                }
                            >
                                <Unlink aria-hidden="true" />
                                {t('Disconnect Google')}
                            </Button>
                        )}
                    </div>
                    {account && !hasPassword && (
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Set a password or add a passkey first, so you can still sign in without Google.',
                            )}
                        </p>
                    )}
                </section>

                <section className="space-y-3">
                    <h3 className="font-medium">{t('Google Drive')}</h3>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'GibiLMS can only see files you pick and copies it makes for you (drive.file). It never takes ownership of your files.',
                        )}
                    </p>
                    {account?.drive ? (
                        <p className="inline-flex items-center gap-2 text-sm">
                            <HardDrive
                                aria-hidden="true"
                                className="size-4 text-status-graded"
                            />
                            {t('Drive connected')}
                            {account.connectedAt
                                ? ` · ${formatDateTime(account.connectedAt)}`
                                : ''}
                        </p>
                    ) : (
                        <>
                            {account?.revoked && (
                                <p className="text-sm text-status-missing">
                                    {t(
                                        'Google access was removed. Connect Google Drive again.',
                                    )}
                                </p>
                            )}
                            {configured && (
                                <Button asChild>
                                    <a href="/settings/google/drive">
                                        <HardDrive aria-hidden="true" />
                                        {t('Connect Google Drive')}
                                    </a>
                                </Button>
                            )}
                        </>
                    )}
                </section>
            </div>
        </>
    );
}
