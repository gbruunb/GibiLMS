import type { UrlMethodPair } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import { usePasskeyVerify } from '@laravel/passkeys/react';
import { Fingerprint } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { notify } from '@/lib/notify';
import { useT } from '@/lib/i18n';

type Props = {
    routes?: {
        options: UrlMethodPair;
        submit: UrlMethodPair;
    };
    label?: string;
    loadingLabel?: string;
    /** Replaces the default: going to the address the server sends back. */
    onSuccess?: () => void;
};

export default function PasskeyVerify({
    routes,
    label,
    loadingLabel,
    onSuccess,
}: Props = {}) {
    const t = useT();
    const { verify, isLoading, error, isSupported } = usePasskeyVerify({
        ...(routes && {
            routes: {
                options: routes.options.url,
                submit: routes.submit.url,
            },
        }),
        onSuccess: (response) => {
            if (onSuccess) {
                onSuccess();
            } else {
                router.visit(response.redirect ?? '/');
            }
        },
    });

    // Not tied to a field: shown as a toast.
    useEffect(() => {
        if (error) {
            notify.error(error);
        }
    }, [error]);

    if (!isSupported) {
        return null;
    }

    return (
        <Button
            type="button"
            variant="outline"
            size="lg"
            className="w-full"
            onClick={verify}
            disabled={isLoading}
        >
            {isLoading ? <Spinner /> : <Fingerprint aria-hidden="true" />}
            {isLoading
                ? (loadingLabel ?? t('Waiting for your passkey...'))
                : (label ?? t('Sign in with a passkey'))}
        </Button>
    );
}
