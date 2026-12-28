import { Form, Head, Link, usePage } from '@inertiajs/react';
import { MailWarning } from 'lucide-react';
import { useEffect } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import Heading from '@/components/heading';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { Field } from '@/components/ui-kit/field';
import { notify } from '@/lib/notify';
import { useT } from '@/lib/i18n';
import { edit } from '@/routes/profile';
import { send } from '@/routes/verification';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
};

export default function Profile({
    mustVerifyEmail,
    status,
    deleteBlocked,
}: {
    mustVerifyEmail: boolean;
    status?: string;
    /** Why the account cannot be deleted, or null. */
    deleteBlocked: string | null;
}) {
    const t = useT();
    const { auth } = usePage<PageProps>().props;

    useEffect(() => {
        if (status === 'verification-link-sent') {
            notify.success(
                t('A new confirmation link was sent to your email.'),
            );
        }
    }, [status, t]);

    return (
        <>
            <Head title={t('Profile')} />

            <section className="space-y-6">
                <Heading
                    variant="small"
                    title={t('Profile')}
                    description={t(
                        'Your name appears to instructors and classmates.',
                    )}
                />

                <Form
                    {...ProfileController.update.form()}
                    options={{ preserveScroll: true }}
                    setDefaultsOnSuccess
                    className="grid gap-5"
                >
                    {({ processing, errors, isDirty }) => (
                        <>
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Field
                                    label={t('First name')}
                                    htmlFor="first_name"
                                    error={errors.first_name}
                                >
                                    <Input
                                        id="first_name"
                                        defaultValue={auth.user.first_name}
                                        name="first_name"
                                        required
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
                                        defaultValue={auth.user.last_name}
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
                            >
                                <Input
                                    id="email"
                                    type="email"
                                    defaultValue={auth.user.email}
                                    name="email"
                                    required
                                    autoComplete="username"
                                    aria-invalid={
                                        errors.email ? true : undefined
                                    }
                                />
                            </Field>

                            {mustVerifyEmail &&
                                auth.user.email_verified_at === null && (
                                    <Alert variant="warning">
                                        <MailWarning aria-hidden="true" />
                                        <AlertTitle>
                                            {t(
                                                'Your email is not confirmed yet.',
                                            )}
                                        </AlertTitle>
                                        <AlertDescription>
                                            <Link
                                                href={send()}
                                                as="button"
                                                className="font-semibold text-primary hover:underline"
                                            >
                                                {t(
                                                    'Send the confirmation link again',
                                                )}
                                            </Link>
                                        </AlertDescription>
                                    </Alert>
                                )}

                            <div>
                                <Button
                                    disabled={processing || !isDirty}
                                    data-test="update-profile-button"
                                >
                                    {processing && <Spinner />}
                                    {t('Save')}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <DeleteUser blocked={deleteBlocked} />
        </>
    );
}

Profile.layout = {
    breadcrumbs: [
        {
            title: 'Profile settings',
            href: edit(),
        },
    ],
};
