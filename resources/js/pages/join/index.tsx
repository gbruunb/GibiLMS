import { Head, useForm, usePage } from '@inertiajs/react';
import { KeyRound, Mail, QrCode } from 'lucide-react';
import { BareHeader } from '@/components/bare-header';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';

/**
 * Join a class by code (CLS-1). Accounts without an institution see only
 * this page (answer to backend-design section 20).
 */
export default function Join({ code }: { code: string | null }) {
    const t = useT();
    const { name, memberships } = usePage().props;
    const form = useForm({ code: code ?? '' });

    return (
        <div className="min-h-svh">
            <Head title={t('Join a class')} />
            <BareHeader name={name} />
            <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
                <h1 className="text-2xl font-semibold">{t('Join a class')}</h1>
                <p className="mt-2 text-muted-foreground">
                    {memberships.length === 0
                        ? t(
                              'Your account is not in any class yet. Enter the code from your instructor, or open the invitation link they emailed you.',
                          )
                        : t('Enter the code from your instructor.')}
                </p>

                <form
                    className="mt-8 space-y-4"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/join');
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor="code">{t('Class code')}</Label>
                        <Input
                            id="code"
                            value={form.data.code}
                            onChange={(e) =>
                                form.setData(
                                    'code',
                                    e.target.value.toUpperCase(),
                                )
                            }
                            autoComplete="off"
                            autoCapitalize="characters"
                            spellCheck={false}
                            className="tabular text-lg tracking-widest"
                            maxLength={12}
                            required
                            autoFocus
                        />
                        <InputError message={form.errors.code} />
                    </div>
                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="w-full"
                    >
                        <KeyRound aria-hidden="true" />
                        {t('Join')}
                    </Button>
                </form>

                <ul className="mt-10 space-y-3 text-sm text-muted-foreground">
                    <li className="flex gap-2">
                        <QrCode
                            aria-hidden="true"
                            className="size-4 shrink-0 translate-y-1"
                        />
                        {t(
                            'Scanning the QR code in class opens the same page with the code filled in.',
                        )}
                    </li>
                    <li className="flex gap-2">
                        <Mail
                            aria-hidden="true"
                            className="size-4 shrink-0 translate-y-1"
                        />
                        {t(
                            'Teaching staff join by email invitation, not by code.',
                        )}
                    </li>
                </ul>
            </main>
        </div>
    );
}
