import { Form } from '@inertiajs/react';
import { TriangleAlert } from 'lucide-react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import Heading from '@/components/heading';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui-kit/field';
import { useT } from '@/lib/i18n';

/** Irreversible, so the button is red and the dialog says what is lost first. */
export default function DeleteUser({ blocked }: { blocked: string | null }) {
    const t = useT();
    const passwordInput = useRef<HTMLInputElement>(null);

    return (
        <section className="space-y-4 border-destructive/30!">
            <Heading
                variant="small"
                title={t('Delete account')}
                description={
                    blocked ??
                    t(
                        'Your account and everything in it is removed for good. This cannot be undone.',
                    )
                }
            />
            {!blocked && (
                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="destructive"
                            data-test="delete-user-button"
                        >
                            {t('Delete account')}
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-destructive-soft text-destructive-foreground">
                                <TriangleAlert
                                    aria-hidden="true"
                                    className="size-5"
                                />
                            </span>
                            <DialogTitle>
                                {t('Delete your account?')}
                            </DialogTitle>
                            <DialogDescription>
                                {t(
                                    'Your profile and your sign-in methods are deleted for good. Enter your password to confirm.',
                                )}
                            </DialogDescription>
                        </DialogHeader>

                        <Form
                            {...ProfileController.destroy.form()}
                            options={{ preserveScroll: true }}
                            onError={() => passwordInput.current?.focus()}
                            resetOnSuccess
                            className="grid gap-5"
                        >
                            {({ resetAndClearErrors, processing, errors }) => (
                                <>
                                    <Field
                                        label={t('Password')}
                                        htmlFor="delete-password"
                                        error={errors.password}
                                    >
                                        <PasswordInput
                                            id="delete-password"
                                            name="password"
                                            ref={passwordInput}
                                            autoComplete="current-password"
                                            aria-invalid={
                                                errors.password
                                                    ? true
                                                    : undefined
                                            }
                                        />
                                    </Field>

                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button
                                                variant="ghost"
                                                onClick={() =>
                                                    resetAndClearErrors()
                                                }
                                            >
                                                {t('Cancel')}
                                            </Button>
                                        </DialogClose>
                                        <Button
                                            variant="destructive"
                                            type="submit"
                                            disabled={processing}
                                            data-test="confirm-delete-user-button"
                                        >
                                            {t('Delete account')}
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    </DialogContent>
                </Dialog>
            )}
        </section>
    );
}
