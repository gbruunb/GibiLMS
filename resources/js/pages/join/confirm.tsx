import { Head, useForm } from '@inertiajs/react';
import { BookOpen, KeyRound, SearchX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FocusCard } from '@/components/ui-kit/focus-card';
import { joinDialog } from '@/lib/join-dialog';
import { notify } from '@/lib/notify';
import { useT } from '@/lib/i18n';

type Props = {
    code: string;
    section: { name: string; course: string; institution: string } | null;
};

/** Opened from a QR code or invite link: confirm before joining (CLS-1). */
export default function JoinConfirm({ code, section }: Props) {
    const t = useT();
    const form = useForm({ code });

    return (
        <>
            <Head title={t('Join a class')} />
            {section ? (
                <FocusCard
                    icon={BookOpen}
                    title={section.course}
                    description={
                        <div className="space-y-3 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                                <Badge variant="neutral">{section.name}</Badge>
                                <Badge variant="outline">
                                    {section.institution}
                                </Badge>
                            </div>
                            <p>{t('You will join as a student.')}</p>
                        </div>
                    }
                >
                    <Button
                        size="lg"
                        className="w-full"
                        disabled={form.processing}
                        onClick={() =>
                            form.post('/join', {
                                onError: (errors) => {
                                    const message = Object.values(errors)[0];

                                    if (message) {
                                        notify.error(String(message));
                                    }
                                },
                            })
                        }
                    >
                        {t('Join this class')}
                    </Button>
                </FocusCard>
            ) : (
                <FocusCard
                    icon={SearchX}
                    tone="danger"
                    title={t('This code does not match an open class')}
                    description={t(
                        'The code may have been changed or closed by the instructor. Ask for the current code.',
                    )}
                >
                    <Button variant="outline" onClick={() => joinDialog.open()}>
                        <KeyRound aria-hidden="true" />
                        {t('Enter a code')}
                    </Button>
                </FocusCard>
            )}
        </>
    );
}
