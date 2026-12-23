import { HardDrive, Link2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notify } from '@/lib/notify';

export type DrivePick = { id: number; name: string; size: number; drive: true };

type PickerDoc = { id: string; name: string };
type PickerResponse = { action: string; docs?: PickerDoc[] };
type GooglePicker = {
    picker: {
        PickerBuilder: new () => {
            addView: (view: unknown) => GooglePickerBuilder;
        };
        ViewId: { DOCS: unknown };
        Action: { PICKED: string };
        Feature: { MULTISELECT_ENABLED: unknown };
    };
};
type GooglePickerBuilder = {
    addView: (view: unknown) => GooglePickerBuilder;
    enableFeature: (feature: unknown) => GooglePickerBuilder;
    setOAuthToken: (token: string) => GooglePickerBuilder;
    setDeveloperKey: (key: string) => GooglePickerBuilder;
    setAppId: (id: string) => GooglePickerBuilder;
    setCallback: (cb: (data: PickerResponse) => void) => GooglePickerBuilder;
    build: () => { setVisible: (visible: boolean) => void };
};

declare global {
    interface Window {
        gapi?: { load: (lib: string, cb: () => void) => void };
        google?: GooglePicker;
    }
}

function csrf(): string {
    const m = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return m ? decodeURIComponent(m[1]) : '';
}

let pickerReady: Promise<void> | null = null;

function loadPicker(): Promise<void> {
    pickerReady ??= new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.onload = () => window.gapi?.load('picker', () => resolve());
        script.onerror = () =>
            reject(new Error('Google Picker could not load.'));
        document.head.appendChild(script);
    });

    return pickerReady;
}

/**
 * "Choose from Google Drive" (SUB-1). Uses the user's own Drive token and the
 * drive.file scope, so the app only sees what is picked here (spec). If Drive
 * is not connected, it offers to connect it instead (spec: the Drive button
 * shows only when connected).
 */
export function DrivePicker({
    connected,
    onPicked,
    label,
}: {
    connected: boolean;
    onPicked: (files: DrivePick[]) => void;
    label?: string;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [busy, setBusy] = useState(false);

    if (!connected) {
        return (
            <Button type="button" variant="outline" asChild>
                <a href="/settings/google/drive">
                    <Link2 aria-hidden="true" />
                    {t('Connect Google Drive')}
                </a>
            </Button>
        );
    }

    const open = async () => {
        setBusy(true);

        try {
            const response = await fetch('/google/drive/token', {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            });
            const body = (await response.json()) as {
                token?: string;
                developerKey?: string;
                appId?: string;
                message?: string;
                connectUrl?: string;
            };

            if (response.status === 409 && body.connectUrl) {
                window.location.href = body.connectUrl;

                return;
            }

            if (!response.ok || !body.token) {
                throw new Error(body.message ?? `HTTP ${response.status}`);
            }

            await loadPicker();
            const google = window.google;

            if (!google) {
                throw new Error('Google Picker could not load.');
            }

            new google.picker.PickerBuilder()
                .addView(google.picker.ViewId.DOCS)
                .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
                .setOAuthToken(body.token)
                .setDeveloperKey(body.developerKey ?? '')
                .setAppId(body.appId ?? '')
                .setCallback(async (data) => {
                    if (
                        data.action !== google.picker.Action.PICKED ||
                        !data.docs
                    ) {
                        return;
                    }

                    const picked: DrivePick[] = [];

                    for (const doc of data.docs) {
                        const res = await fetch(path('drive/files'), {
                            method: 'POST',
                            credentials: 'same-origin',
                            headers: {
                                'Content-Type': 'application/json',
                                Accept: 'application/json',
                                'X-XSRF-TOKEN': csrf(),
                            },
                            body: JSON.stringify({ drive_file_id: doc.id }),
                        });

                        if (res.ok) {
                            picked.push((await res.json()) as DrivePick);
                        } else {
                            notify.error(
                                t('Could not attach :name', { name: doc.name }),
                            );
                        }
                    }

                    onPicked(picked);
                })
                .build()
                .setVisible(true);
        } catch (error) {
            notify.error(t('Google Drive is not available right now'), {
                description: (error as Error).message,
            });
        } finally {
            setBusy(false);
        }
    };

    return (
        <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void open()}
        >
            <HardDrive aria-hidden="true" />
            {label ?? t('Choose from Google Drive')}
        </Button>
    );
}
