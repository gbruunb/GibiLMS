import { useForm } from '@inertiajs/react';
import { KeyRound, Mail, QrCode } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui-kit/field';
import { joinDialog, useJoinDialog } from '@/lib/join-dialog';
import { useT } from '@/lib/i18n';

/** Join a class by code (CLS-1), from anywhere in the app. */
export function JoinDialog() {
    const t = useT();
    const { open, code } = useJoinDialog();
    const form = useForm({ code });
    const [attempt, setAttempt] = useState(0);

    // A new code arrives when the dialog is opened from a QR link.
    useEffect(() => {
        if (open) {
            form.setData('code', code);
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, code]);

    return (
        <Dialog open={open} onOpenChange={(o) => !o && joinDialog.close()}>
            <DialogContent className="sm:max-w-md">
                <form
                    className="grid gap-5"
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/join', {
                            preserveScroll: true,
                            onSuccess: () => joinDialog.close(),
                            onError: () => setAttempt((n) => n + 1),
                        });
                    }}
                >
                    <DialogHeader>
                        <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                            <KeyRound aria-hidden="true" className="size-5" />
                        </span>
                        <DialogTitle>{t('Join a class')}</DialogTitle>
                        <DialogDescription>
                            {t('Enter the code from your instructor.')}
                        </DialogDescription>
                    </DialogHeader>

                    <Field
                        label={t('Class code')}
                        htmlFor="join-code"
                        error={form.errors.code}
                    >
                        <Input
                            id="join-code"
                            key={attempt}
                            data-shake={attempt > 0 ? '' : undefined}
                            aria-invalid={form.errors.code ? true : undefined}
                            value={form.data.code}
                            onChange={(e) =>
                                form.setData(
                                    'code',
                                    e.target.value.toUpperCase(),
                                )
                            }
                            placeholder="ABCD1234"
                            autoComplete="off"
                            autoCapitalize="characters"
                            spellCheck={false}
                            className="tabular h-12 text-center text-xl font-semibold tracking-[0.3em] uppercase"
                            maxLength={12}
                            required
                            autoFocus
                        />
                    </Field>

                    <ul className="grid gap-2 rounded-lg bg-surface p-3 text-sm text-muted-foreground">
                        <li className="flex gap-2">
                            <QrCode
                                aria-hidden="true"
                                className="mt-0.5 size-4 shrink-0"
                            />
                            {t(
                                'Scanning the QR code in class opens the same page with the code filled in.',
                            )}
                        </li>
                        <li className="flex gap-2">
                            <Mail
                                aria-hidden="true"
                                className="mt-0.5 size-4 shrink-0"
                            />
                            {t(
                                'Teaching staff join by email invitation, not by code.',
                            )}
                        </li>
                    </ul>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => joinDialog.close()}
                        >
                            {t('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={form.processing || form.data.code === ''}
                        >
                            {t('Join')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
