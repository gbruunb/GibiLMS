import { Head, Link, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { LockoutNotice, useLockout } from '@/components/auth/lockout-notice';
import { OrDivider } from '@/components/auth/or-divider';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Field } from '@/components/ui-kit/field';
import { notify } from '@/lib/notify';
import { useT } from '@/lib/i18n';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    canResetPassword: boolean;
    canUseGoogle: boolean;
};

/** Google mark in its own colors (brand asset, not decoration). */
function GoogleMark() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
            <path
                fill="#4285F4"
                d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z"
            />
            <path
                fill="#34A853"
                d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
            />
            <path
                fill="#FBBC05"
                d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z"
            />
            <path
                fill="#EA4335"
                d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
            />
        </svg>
    );
}

export default function Login({ canResetPassword, canUseGoogle }: Props) {
    const t = useT();
    const lockout = useLockout();
    const [attempt, setAttempt] = useState(0);
    const form = useForm({ email: '', password: '', remember: false });
    // `credentials` is not a form field: the server reports wrong email or password under it.
    const errors = form.errors as Record<string, string | undefined>;
    const wrong = Boolean(errors.credentials);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(store().url, {
            onError: (result) => {
                const message = (result as Record<string, string>).credentials;

                if (message) {
                    // Not about one field: a toast, both fields marked, a short shake.
                    notify.error(message);
                    setAttempt((n) => n + 1);
                }
            },
            // A stale "wrong password" toast should not follow the user into the app.
            // The password stays after a failed attempt so it can be corrected.
            onSuccess: () => notify.dismiss(),
        });
    };

    return (
        <>
            <Head title={t('Log in')} />

            <LockoutNotice seconds={lockout} />

            <form onSubmit={submit} className="grid gap-5" noValidate>
                <Field
                    label={t('Email')}
                    htmlFor="email"
                    error={form.errors.email}
                >
                    <Input
                        id="email"
                        key={`email-${attempt}`}
                        type="email"
                        name="email"
                        value={form.data.email}
                        onChange={(e) => {
                            form.setData('email', e.target.value);
                            form.clearErrors();
                        }}
                        aria-invalid={
                            wrong || form.errors.email ? true : undefined
                        }
                        data-shake={attempt > 0 ? '' : undefined}
                        required
                        autoFocus
                        autoComplete="email"
                        placeholder="name@university.ac.th"
                    />
                </Field>

                <Field
                    label={t('Password')}
                    htmlFor="password"
                    error={form.errors.password}
                    action={
                        canResetPassword && (
                            <Link
                                href={request()}
                                className="text-sm font-medium text-primary hover:underline"
                            >
                                {t('Forgot password?')}
                            </Link>
                        )
                    }
                >
                    <PasswordInput
                        id="password"
                        key={`password-${attempt}`}
                        name="password"
                        value={form.data.password}
                        onChange={(e) => {
                            form.setData('password', e.target.value);
                            form.clearErrors();
                        }}
                        aria-invalid={
                            wrong || form.errors.password ? true : undefined
                        }
                        data-shake={attempt > 0 ? '' : undefined}
                        required
                        autoComplete="current-password"
                    />
                </Field>

                <div className="flex items-center gap-2.5">
                    <Checkbox
                        id="remember"
                        checked={form.data.remember}
                        onCheckedChange={(v) =>
                            form.setData('remember', v === true)
                        }
                    />
                    <Label htmlFor="remember" className="font-normal">
                        {t('Keep me signed in on this device')}
                    </Label>
                </div>

                <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={form.processing || lockout > 0}
                    data-test="login-button"
                >
                    {form.processing && <Spinner />}
                    {t('Log in')}
                </Button>
            </form>

            <OrDivider label={t('or')} />

            <div className="grid gap-2.5">
                {canUseGoogle && (
                    // AUTH-1: Google or email and password, with the same rights.
                    <Button
                        variant="outline"
                        size="lg"
                        className="w-full"
                        asChild
                    >
                        <a href="/auth/google/redirect">
                            <GoogleMark />
                            {t('Continue with Google')}
                        </a>
                    </Button>
                )}
                <PasskeyVerify />
            </div>

            <p className="text-center text-sm text-muted-foreground">
                {t("Don't have an account?")}{' '}
                <Link
                    href={register()}
                    className="font-semibold text-primary hover:underline"
                >
                    {t('Sign up')}
                </Link>
            </p>
        </>
    );
}

Login.layout = {
    title: 'Welcome back',
    description: 'Sign in to see your work and classes.',
};
