import { Link } from '@inertiajs/react';
import { CalendarClock, ListChecks, ShieldCheck } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { ThemeToggle } from '@/components/theme-toggle';
import { useT } from '@/lib/i18n';
import type { AuthLayoutProps } from '@/types';

/*
 * Sign-in pages: brand panel on the left (desktop only), the form on the
 * right. The form is the only thing that needs reading, so it sits alone in
 * a calm column; the panel says what GibiLMS is for in three short lines.
 */
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const t = useT();
    const points = [
        {
            icon: ListChecks,
            text: t('Every assignment from every course in one list'),
        },
        {
            icon: CalendarClock,
            text: t(
                'Due dates you can trust, with a receipt for every submission',
            ),
        },
        { icon: ShieldCheck, text: t('Each university keeps its own data') },
    ];

    return (
        <div className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <aside className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex">
                <Link
                    href="/"
                    className="flex items-center gap-2.5 text-lg font-semibold"
                >
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary-foreground/15">
                        <AppLogoIcon className="size-6" />
                    </span>
                    GibiLMS
                </Link>
                <div className="max-w-md space-y-8">
                    <p className="text-3xl leading-normal font-semibold">
                        {t('Know what is due, submit with confidence.')}
                    </p>
                    <ul className="space-y-4">
                        {points.map(({ icon: Icon, text }) => (
                            <li key={text} className="flex items-start gap-3">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15">
                                    <Icon
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                </span>
                                <span className="pt-1 text-primary-foreground/90">
                                    {text}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
                <p className="text-sm text-primary-foreground/70">
                    {t('A shared LMS for many universities')}
                </p>
                {/* Flat decorative squares, no gradient. */}
                <span
                    aria-hidden="true"
                    className="absolute -right-16 -bottom-16 size-64 rotate-12 rounded-[3rem] border-[28px] border-primary-foreground/8"
                />
            </aside>

            <main className="flex flex-col">
                <div className="flex items-center justify-between p-4 sm:p-6">
                    <Link
                        href="/"
                        className="flex items-center gap-2 font-semibold lg:invisible"
                    >
                        <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                            <AppLogoIcon className="size-5" />
                        </span>
                        GibiLMS
                    </Link>
                    <ThemeToggle />
                </div>
                <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-6">
                    <div className="w-full max-w-sm space-y-8">
                        {(title || description) && (
                            <div className="space-y-2">
                                {title && (
                                    <h1 className="text-2xl font-semibold">
                                        {t(title)}
                                    </h1>
                                )}
                                {description && (
                                    <p className="text-muted-foreground">
                                        {t(description)}
                                    </p>
                                )}
                            </div>
                        )}
                        {children}
                    </div>
                </div>
            </main>
        </div>
    );
}
