import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { MailCheck, MailX } from 'lucide-react';
import { BareHeader } from '@/components/bare-header';
import InputError from '@/components/input-error';
import { AccountIndicator } from '@/components/lms/account-indicator';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

type Props = {
    token: string;
    invitation: {
        email: string;
        role: 'institution_admin' | 'instructor' | 'ta' | 'student';
        institution: string;
        course: string | null;
        section: string | null;
        usable: boolean;
        emailMatches: boolean;
    } | null;
};

export default function InviteShow({ token, invitation }: Props) {
    const t = useT();
    const { name, auth } = usePage().props;
    const form = useForm({});
    const roles = {
        institution_admin: t('Institution admin'),
        instructor: t('Instructor'),
        ta: t('Teaching assistant'),
        student: t('Student'),
    };

    return (
        <div className="min-h-svh">
            <Head title={t('Invitation')} />
            <BareHeader name={name} />
            <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
                {invitation && invitation.usable ? (
                    <div className="space-y-6">
                        <MailCheck
                            aria-hidden="true"
                            className="size-8 text-primary"
                            strokeWidth={1.5}
                        />
                        <div>
                            <h1 className="text-2xl font-semibold">
                                {t('You are invited as :role', {
                                    role: roles[invitation.role],
                                })}
                            </h1>
                            <p className="mt-1 text-muted-foreground">
                                {[
                                    invitation.course,
                                    invitation.section,
                                    invitation.institution,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        </div>
                        {/* P5: the invite may be for another address than the one signed in. */}
                        <AccountIndicator
                            email={auth.user.email}
                            expectedEmail={
                                invitation.emailMatches
                                    ? undefined
                                    : invitation.email
                            }
                        />
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post(`/invite/${token}`);
                            }}
                        >
                            <InputError
                                message={
                                    (form.errors as Record<string, string>)
                                        .token
                                }
                                className="mb-3"
                            />
                            <Button type="submit" disabled={form.processing}>
                                {t('Accept invitation')}
                            </Button>
                        </form>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <MailX
                            aria-hidden="true"
                            className="size-8 text-primary"
                            strokeWidth={1.5}
                        />
                        <h1 className="text-2xl font-semibold">
                            {t('This invitation cannot be used')}
                        </h1>
                        <p className="text-muted-foreground">
                            {t(
                                'It has expired or was already accepted. Ask the person who invited you to send a new one.',
                            )}
                        </p>
                        <Button variant="outline" asChild>
                            <Link href="/">{t('Go to home')}</Link>
                        </Button>
                    </div>
                )}
            </main>
        </div>
    );
}
