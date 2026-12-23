import { Head, useForm } from '@inertiajs/react';
import { BellRing } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import { notify } from '@/lib/notify';

type Mode = 'instant' | 'digest' | 'off';
type Props = {
    preferences: { in_app: Mode; email: Mode; push: Mode };
    pushKey: string | null;
    pushSubscribed: boolean;
};

function csrf(): string {
    const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return m ? decodeURIComponent(m[1]) : '';
}

function base64ToUint8(base64: string): Uint8Array {
    const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4))
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** Default channels for every course; mute one course from its page (NTF-3). */
export default function NotificationSettings({
    preferences,
    pushKey,
    pushSubscribed,
}: Props) {
    const t = useT();
    const form = useForm(preferences);
    const [subscribed, setSubscribed] = useState(pushSubscribed);
    const labels: Record<Mode, string> = {
        instant: t('Right away'),
        digest: t('In the daily summary (18:00)'),
        off: t('Off'),
    };
    const channels = [
        ['in_app', t('In the app')],
        ['email', t('Email')],
        ['push', t('Phone or browser push')],
    ] as const;

    const enablePush = async () => {
        if (
            !pushKey ||
            !('serviceWorker' in navigator) ||
            !('PushManager' in window)
        ) {
            notify.error(
                t('This browser does not support push notifications.'),
            );

            return;
        }

        try {
            const registration =
                await navigator.serviceWorker.register('/sw.js');
            const permission = await Notification.requestPermission();

            if (permission !== 'granted') {
                notify.warning(
                    t(
                        'Notifications are blocked. Allow them in the browser settings, then try again.',
                    ),
                );

                return;
            }

            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: base64ToUint8(pushKey) as BufferSource,
            });
            await fetch('/push-subscriptions', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': csrf(),
                },
                body: JSON.stringify(subscription.toJSON()),
            });
            setSubscribed(true);
            notify.success(t('Push notifications are on for this device.'));
        } catch (error) {
            notify.error(t('Could not turn on push notifications.'), {
                description: (error as Error).message,
            });
        }
    };

    return (
        <>
            <Head title={t('Notification settings')} />
            <div className="space-y-8">
                <Heading
                    variant="small"
                    title={t('Notifications')}
                    description={t(
                        'Choose how you hear about new work, due dates, returns and grades. Emails never include scores.',
                    )}
                />
                <form
                    className="max-w-md space-y-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put('/settings/notifications', {
                            preserveScroll: true,
                        });
                    }}
                >
                    {channels.map(([key, label]) => (
                        <div key={key} className="grid gap-2">
                            <Label htmlFor={`ch-${key}`}>{label}</Label>
                            <Select
                                value={form.data[key]}
                                onValueChange={(v) =>
                                    form.setData(key, v as Mode)
                                }
                            >
                                <SelectTrigger id={`ch-${key}`}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {(key === 'email'
                                        ? ([
                                              'instant',
                                              'digest',
                                              'off',
                                          ] as Mode[])
                                        : (['instant', 'off'] as Mode[])
                                    ).map((m) => (
                                        <SelectItem key={m} value={m}>
                                            {labels[m]}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    ))}
                    <Button type="submit" disabled={form.processing}>
                        {t('Save')}
                    </Button>
                </form>
                {pushKey && (
                    <div className="max-w-md space-y-2">
                        <h3 className="font-medium">
                            {t('Push on this device')}
                        </h3>
                        {subscribed ? (
                            <p className="text-sm text-muted-foreground">
                                {t(
                                    'This account receives push notifications on at least one device.',
                                )}
                            </p>
                        ) : null}
                        <Button
                            variant="outline"
                            onClick={() => void enablePush()}
                        >
                            <BellRing aria-hidden="true" />
                            {t('Turn on push for this device')}
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
}
