import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import { MailCheck, MailX } from 'lucide-react';
import { AccountIndicator } from '@/components/lms/account-indicator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FocusCard } from '@/components/ui-kit/focus-card';
import { notify } from '@/lib/notify';
import { logout } from '@/routes';
import { useT } from '@/lib/i18n';

type Props = {
    /** Where "Accept" posts: the email's token link, or the bell's id link. */
    acceptUrl: string;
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

export default function InviteShow({ acceptUrl, invitation }: Props) {
    const t = useT();
    const { auth } = usePage().props;
    const form = useForm({});
    const roles = {
        institution_admin: t('Institution admin'),
        instructor: t('Instructor'),
        ta: t('Teaching assistant'),
        student: t('Student'),
    };

    return (
        <>
            <Head title={t('Invitation')} />
            {invitation && invitation.usable ? (
                <FocusCard
                    icon={MailCheck}
                    title={t('You are invited as :role', {
                        role: roles[invitation.role],
                    })}
                    description={
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {invitation.course && (
                                <Badge>{invitation.course}</Badge>
                            )}
                            {invitation.section && (
                                <Badge variant="neutral">
                                    {invitation.section}
                                </Badge>
                            )}
                            <Badge variant="outline">
                                {invitation.institution}
                            </Badge>
                        </div>
                    }
                >
                    {/* P5: the invite may be for another address than the one signed in. */}
                    <AccountIndicator
                        email={auth.user.email}
                        expectedEmail={
                            invitation.emailMatches
                                ? undefined
                                : invitation.email
                        }
                        onSwitch={() => router.post(logout().url)}
                    />
                    {invitation.emailMatches ? (
                        <Button
                            size="lg"
                            className="w-full"
                            disabled={form.processing}
                            onClick={() =>
                                form.post(acceptUrl, {
                                    onError: (errors) => {
                                        const message =
                                            Object.values(errors)[0];

                                        if (message) {
                                            notify.error(String(message));
                                        }
                                    },
                                })
                            }
                        >
                            {t('Accept invitation')}
                        </Button>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Switch to that account, then open the link in the email again.',
                            )}
                        </p>
                    )}
                </FocusCard>
            ) : (
                <FocusCard
                    icon={MailX}
                    tone="danger"
                    title={t('This invitation cannot be used')}
                    description={t(
                        'It has expired or was already accepted. Ask the person who invited you to send a new one.',
                    )}
                >
                    <Button variant="outline" asChild>
                        <Link href="/">{t('Go to home')}</Link>
                    </Button>
                </FocusCard>
            )}
        </>
    );
}
