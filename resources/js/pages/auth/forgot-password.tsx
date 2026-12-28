import { Form, Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Field } from '@/components/ui-kit/field';
import { useT } from '@/lib/i18n';
import { login } from '@/routes';
import { email } from '@/routes/password';

/** The result comes back as a toast (AUTH-05 feedback). */
export default function ForgotPassword({
    email: initialEmail = '',
}: {
    email?: string;
}) {
    const t = useT();

    return (
        <>
            <Head title={t('Forgot password')} />
            <Form {...email.form()} className="grid gap-5">
                {({ processing, errors }) => (
                    <>
                        <Field
                            label={t('Email')}
                            htmlFor="email"
                            error={errors.email}
                        >
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                defaultValue={initialEmail}
                                autoFocus
                                required
                                placeholder="name@university.ac.th"
                                aria-invalid={errors.email ? true : undefined}
                            />
                        </Field>
                        <Button
                            size="lg"
                            className="w-full"
                            disabled={processing}
                            data-test="email-password-reset-link-button"
                        >
                            {processing && <Spinner />}
                            {t('Send reset link')}
                        </Button>
                    </>
                )}
            </Form>
            <Link
                href={login()}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft aria-hidden="true" className="size-4" />
                {t('Back to sign in')}
            </Link>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Forgot your password?',
    description:
        'Enter your email and we will send a link to set a new password. The link works for 15 minutes.',
};
