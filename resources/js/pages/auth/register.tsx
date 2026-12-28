import { Form, Head, Link } from '@inertiajs/react';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Field } from '@/components/ui-kit/field';
import { useT } from '@/lib/i18n';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
};

export default function Register({ passwordRules }: Props) {
    const t = useT();

    return (
        <>
            <Head title={t('Sign up')} />
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="grid gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Field
                                label={t('First name')}
                                htmlFor="first_name"
                                error={errors.first_name}
                            >
                                <Input
                                    id="first_name"
                                    name="first_name"
                                    required
                                    autoFocus
                                    autoComplete="given-name"
                                    aria-invalid={
                                        errors.first_name ? true : undefined
                                    }
                                />
                            </Field>
                            <Field
                                label={t('Last name')}
                                htmlFor="last_name"
                                error={errors.last_name}
                            >
                                <Input
                                    id="last_name"
                                    name="last_name"
                                    required
                                    autoComplete="family-name"
                                    aria-invalid={
                                        errors.last_name ? true : undefined
                                    }
                                />
                            </Field>
                        </div>
                        <Field
                            label={t('Email')}
                            htmlFor="email"
                            error={errors.email}
                            hint={t(
                                'Use the email your university gave you if you have one.',
                            )}
                        >
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                required
                                autoComplete="email"
                                placeholder="name@university.ac.th"
                                aria-invalid={errors.email ? true : undefined}
                            />
                        </Field>
                        <Field
                            label={t('Password')}
                            htmlFor="password"
                            error={errors.password}
                        >
                            <PasswordInput
                                id="password"
                                name="password"
                                required
                                autoComplete="new-password"
                                passwordrules={passwordRules}
                                aria-invalid={
                                    errors.password ? true : undefined
                                }
                            />
                        </Field>
                        <Field
                            label={t('Confirm password')}
                            htmlFor="password_confirmation"
                            error={errors.password_confirmation}
                        >
                            <PasswordInput
                                id="password_confirmation"
                                name="password_confirmation"
                                required
                                autoComplete="new-password"
                                aria-invalid={
                                    errors.password_confirmation
                                        ? true
                                        : undefined
                                }
                            />
                        </Field>
                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 w-full"
                            disabled={processing}
                            data-test="register-user-button"
                        >
                            {processing && <Spinner />}
                            {t('Create account')}
                        </Button>
                        <p className="text-center text-sm text-muted-foreground">
                            {t('Already have an account?')}{' '}
                            <Link
                                href={login()}
                                className="font-semibold text-primary hover:underline"
                            >
                                {t('Log in')}
                            </Link>
                        </p>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Create your account',
    description:
        'After you confirm your email, join a class with the code from your instructor.',
};
