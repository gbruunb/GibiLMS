import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { BookOpen, SearchX } from 'lucide-react';
import { BareHeader } from '@/components/bare-header';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

type Props = {
    code: string;
    section: { name: string; course: string; institution: string } | null;
};

/** Opened from a QR code or invite link: confirm before joining (CLS-1). */
export default function JoinConfirm({ code, section }: Props) {
    const t = useT();
    const { name } = usePage().props;
    const form = useForm({ code });

    return (
        <div className="min-h-svh">
            <Head title={t('Join a class')} />
            <BareHeader name={name} />
            <main className="mx-auto max-w-md px-4 py-10 sm:py-16">
                {section ? (
                    <>
                        <BookOpen
                            aria-hidden="true"
                            className="size-8 text-primary"
                            strokeWidth={1.5}
                        />
                        <h1 className="mt-4 text-2xl font-semibold">
                            {section.course}
                        </h1>
                        <p className="mt-1 text-muted-foreground">
                            {section.name} · {section.institution}
                        </p>
                        <p className="mt-6">
                            {t('You will join as a student.')}
                        </p>
                        <form
                            className="mt-6"
                            onSubmit={(e) => {
                                e.preventDefault();
                                form.post('/join');
                            }}
                        >
                            <InputError
                                message={form.errors.code}
                                className="mb-3"
                            />
                            <Button type="submit" disabled={form.processing}>
                                {t('Join this class')}
                            </Button>
                        </form>
                    </>
                ) : (
                    <>
                        <SearchX
                            aria-hidden="true"
                            className="size-8 text-primary"
                            strokeWidth={1.5}
                        />
                        <h1 className="mt-4 text-2xl font-semibold">
                            {t('This code does not match an open class')}
                        </h1>
                        <p className="mt-2 text-muted-foreground">
                            {t(
                                'The code may have been changed or closed by the instructor. Ask for the current code.',
                            )}
                        </p>
                        <Button variant="outline" className="mt-6" asChild>
                            <Link href="/join">{t('Enter a code')}</Link>
                        </Button>
                    </>
                )}
            </main>
        </div>
    );
}
