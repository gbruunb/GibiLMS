import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GoogleMark } from '@/components/auth/google-mark';
import { OrDivider } from '@/components/auth/or-divider';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { Field } from '@/components/ui-kit/field';
import {
    index as passkeyOptions,
    store as passkeyConfirm,
} from '@/actions/Laravel/Passkeys/Http/Controllers/PasskeyConfirmationController';
import { confirmPassword, useConfirmPassword } from '@/lib/confirm-password';
import { useT } from '@/lib/i18n';
import { csrfToken } from '@/lib/upload';
import { confirm as googleConfirm } from '@/routes/google';
import { store } from '@/routes/password/confirm';

/**
 * Asks for the password again before a security change, over the current
 * page. An account with no password (signed up with Google) confirms by
 * signing in at Google again instead.
 */
export function ConfirmPasswordDialog() {
    const t = useT();
    const { open, retry, withGoogle } = useConfirmPassword();
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (open) {
            setPassword('');
            setError(null);
            setAttempt(0);
        }
    }, [open]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setError(null);

        try {
            const response = await fetch(store.url(), {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                    'X-XSRF-TOKEN': csrfToken(),
                },
                body: JSON.stringify({ password }),
            });

            if (response.ok) {
                confirmPassword.confirmed();

                return;
            }

            const body = (await response.json().catch(() => ({}))) as {
                message?: string;
                errors?: { password?: string[] };
            };

            // The password stays so it can be corrected.
            const fallback: Record<number, string> = {
                419: t('This page expired. Please try again.'),
                429: t(
                    'For security, requests are limited. Wait a moment and try again.',
                ),
            };

            setError(
                body.errors?.password?.[0] ??
                    fallback[response.status] ??
                    body.message ??
                    t('This page expired. Please try again.'),
            );
            setAttempt((n) => n + 1);
        } finally {
            setProcessing(false);
        }
    };

    // Back to the page that asked, or to this one if it was a form send.
    const back = retry?.method === 'get' ? retry.url : window.location.href;

    return (
        <Dialog
            open={open}
            onOpenChange={(o) => !o && confirmPassword.cancel()}
        >
            <DialogContent className="sm:max-w-md">
                {withGoogle ? (
                    <div className="grid gap-5">
                        <DialogHeader>
                            <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                                <ShieldCheck
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </span>
                            <DialogTitle>{t('Confirm it is you')}</DialogTitle>
                            <DialogDescription>
                                {t(
                                    'This area changes your security settings. Your account signs in with Google and has no password yet, so confirm with Google to continue.',
                                )}
                            </DialogDescription>
                        </DialogHeader>
                        <Button size="lg" className="w-full" asChild>
                            <a
                                href={googleConfirm.url({
                                    query: { retry: back },
                                })}
                            >
                                <GoogleMark />
                                {t('Confirm with Google')}
                            </a>
                        </Button>
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => confirmPassword.cancel()}
                            >
                                {t('Cancel')}
                            </Button>
                        </DialogFooter>
                    </div>
                ) : (
                    <form className="grid gap-5" onSubmit={submit}>
                        <DialogHeader>
                            <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                                <ShieldCheck
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </span>
                            <DialogTitle>{t('Confirm it is you')}</DialogTitle>
                            <DialogDescription>
                                {t(
                                    'This area changes your security settings. Enter your password to continue.',
                                )}
                            </DialogDescription>
                        </DialogHeader>

                        <Field
                            label={t('Password')}
                            htmlFor="confirm-password"
                            error={error ?? undefined}
                        >
                            <PasswordInput
                                id="confirm-password"
                                key={attempt}
                                data-shake={attempt > 0 ? '' : undefined}
                                name="password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                aria-invalid={error ? true : undefined}
                                required
                                autoFocus
                            />
                        </Field>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => confirmPassword.cancel()}
                            >
                                {t('Cancel')}
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing || password === ''}
                                data-test="confirm-password-button"
                            >
                                {processing && <Spinner />}
                                {t('Confirm')}
                            </Button>
                        </DialogFooter>
                    </form>
                )}

                <OrDivider label={t('or')} />
                <PasskeyVerify
                    routes={{
                        options: passkeyOptions(),
                        submit: passkeyConfirm(),
                    }}
                    label={t('Confirm with a passkey')}
                    loadingLabel={t('Waiting for your passkey...')}
                    onSuccess={() => confirmPassword.confirmed()}
                />
            </DialogContent>
        </Dialog>
    );
}
