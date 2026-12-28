import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ask } from '@/lib/ask';
import { useT } from '@/lib/i18n';

/** Cancels an invitation that is still waiting, after asking. */
export function RevokeInvitation({
    url,
    email,
}: {
    url: string;
    email: string;
}) {
    const t = useT();

    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t('Cancel the invitation for :email', { email })}
            onClick={async () =>
                (await ask({
                    message: t(
                        'Cancel the invitation for :email? Its link stops working.',
                        { email },
                    ),
                    confirmLabel: t('Cancel invitation'),
                })) && router.delete(url, { preserveScroll: true })
            }
        >
            <X aria-hidden="true" />
            {t('Cancel invitation')}
        </Button>
    );
}
