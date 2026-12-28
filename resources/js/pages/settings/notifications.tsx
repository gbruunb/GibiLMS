import { Head, useForm } from '@inertiajs/react';
import { Bell, BellRing, Mail, Smartphone } from 'lucide-react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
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

    const icons = { in_app: Bell, email: Mail, push: Smartphone } as const;

    return (
        <>
            <Head title={t('Notification settings')} />
            <section className="space-y-5">
                <Heading
                    variant="small"
                    title={t('Notifications')}
                    description={t(
                        'Choose how you hear about new work, due dates, returns and grades. Emails never include scores.',
                    )}
                />
                <form
                    className="space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.put('/settings/notifications', {
                            preserveScroll: true,
                        });
                    }}
                >
                    {/* One click per choice: segmented buttons instead of dropdowns. */}
                    <ul className="divide-y overflow-hidden rounded-lg border">
                        {channels.map(([key, label]) => {
                            const Icon = icons[key];
                            const modes: Mode[] =
                                key === 'email'
                                    ? ['instant', 'digest', 'off']
                                    : ['instant', 'off'];

                            return (
                                <li
                                    key={key}
                                    className="flex flex-wrap items-center gap-3 p-3"
                                >
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                                        <Icon
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </span>
                                    <span
                                        id={`ch-${key}`}
                                        className="min-w-28 flex-1 font-medium"
                                    >
                                        {label}
                                    </span>
                                    <ToggleGroup
                                        type="single"
                                        size="sm"
                                        aria-labelledby={`ch-${key}`}
                                        value={form.data[key]}
                                        onValueChange={(v) =>
                                            v && form.setData(key, v as Mode)
                                        }
                                    >
                                        {modes.map((m) => (
                                            <ToggleGroupItem key={m} value={m}>
                                                {labels[m]}
                                            </ToggleGroupItem>
                                        ))}
                                    </ToggleGroup>
                                </li>
                            );
                        })}
                    </ul>
                    <Button
                        type="submit"
                        disabled={form.processing || !form.isDirty}
                    >
                        {t('Save')}
                    </Button>
                </form>
            </section>
            {pushKey && (
                <section className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                        <Heading
                            variant="small"
                            title={t('Push on this device')}
                            description={t(
                                'Get a pop-up on this phone or computer even when GibiLMS is closed.',
                            )}
                        />
                        <Badge variant={subscribed ? 'success' : 'neutral'} dot>
                            {subscribed ? t('On') : t('Off')}
                        </Badge>
                    </div>
                    <Button variant="outline" onClick={() => void enablePush()}>
                        <BellRing aria-hidden="true" />
                        {t('Turn on push for this device')}
                    </Button>
                </section>
            )}
        </>
    );
}
