import { Form, Head, Link } from '@inertiajs/react';
import { MailCheck } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { notify } from '@/lib/notify';
import { useT } from '@/lib/i18n';
import { logout } from '@/routes';
import { send } from '@/routes/verification';

export default function VerifyEmail({ status }: { status?: string }) {
    const t = useT();

    useEffect(() => {
        if (status === 'verification-link-sent') {
            notify.success(
                t('A new confirmation link was sent to your email.'),
            );
        }
    }, [status, t]);

    return (
        <>
            <Head title={t('Confirm your email')} />
            <div className="flex items-start gap-3 rounded-xl border bg-card p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                    <MailCheck aria-hidden="true" className="size-5" />
                </span>
                <p className="text-sm text-muted-foreground">
                    {t(
                        'Open the email from GibiLMS and press the confirm link. Check the spam folder if it is not in your inbox within a minute.',
                    )}
                </p>
            </div>
            <Form {...send.form()} className="grid gap-3">
                {({ processing }) => (
                    <>
                        <Button
                            variant="outline"
                            size="lg"
                            className="w-full"
                            disabled={processing}
                        >
                            {processing && <Spinner />}
                            {t('Send the link again')}
                        </Button>
                        <Button variant="ghost" className="w-full" asChild>
                            <Link href={logout()} as="button">
                                {t('Log out')}
                            </Link>
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Confirm your email',
    description:
        'We sent a link to your email. Confirm it to start using GibiLMS.',
};
