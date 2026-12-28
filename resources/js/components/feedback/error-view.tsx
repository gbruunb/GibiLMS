import { Link } from '@inertiajs/react';
import {
    ArrowLeft,
    House,
    LogIn,
    RotateCw,
    SearchX,
    ServerCrash,
    ShieldX,
    Timer,
    Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

export type ErrorStatus = 401 | 403 | 404 | 429 | 500 | 503;

type Copy = {
    icon: LucideIcon;
    title: string;
    description: string;
    actions: ('login' | 'back' | 'home' | 'reload')[];
};

// Each message says what happened and what to do next (spec UX rules).
const COPY: Record<ErrorStatus, Copy> = {
    401: {
        icon: LogIn,
        title: 'Please sign in',
        description:
            'This page is for signed-in users. After you sign in, you will come back here.',
        actions: ['login', 'back'],
    },
    403: {
        icon: ShieldX,
        title: 'You do not have access to this page',
        description:
            'Your account cannot open this. If you think it should, contact your instructor or your institution admin.',
        actions: ['back', 'home'],
    },
    404: {
        icon: SearchX,
        title: 'Page not found',
        description:
            'The link may be mistyped, or the page was moved or deleted. Check the link or go back to the home page.',
        actions: ['home', 'back'],
    },
    429: {
        icon: Timer,
        title: 'Too many requests',
        description:
            'For security, requests are limited. Wait a moment and try again.',
        actions: ['reload', 'back'],
    },
    500: {
        icon: ServerCrash,
        title: 'Something failed on our side',
        description:
            'The server could not complete this request. Work you submitted or saved before is safe. Try reloading in a moment.',
        actions: ['reload', 'home'],
    },
    503: {
        icon: Wrench,
        title: 'Down for maintenance',
        description:
            'The system is being updated and will be back soon. Try again later.',
        actions: ['reload'],
    },
};

export function ErrorView({
    status,
    homeUrl,
    loginUrl,
    retryAfter,
}: {
    status: ErrorStatus;
    homeUrl: string;
    loginUrl?: string | null;
    retryAfter?: string | null;
}) {
    const t = useT();
    const { icon: Icon, title, description, actions } = COPY[status];

    return (
        <section
            aria-labelledby="error-title"
            className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-sm sm:p-8"
        >
            <div className="flex items-center justify-between gap-3">
                <span className="flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-foreground">
                    <Icon aria-hidden="true" className="size-6" />
                </span>
                <span className="tabular rounded-lg bg-secondary px-2.5 py-1 text-sm font-semibold text-secondary-foreground">
                    {t('Error code :status', { status })}
                </span>
            </div>
            <h1 id="error-title" className="mt-6 text-2xl font-semibold">
                {t(title)}
            </h1>
            <p className="mt-3 text-muted-foreground">{t(description)}</p>
            {status === 429 && retryAfter && (
                <p className="tabular mt-2 text-sm">
                    {t('You can try again in :seconds seconds.', {
                        seconds: retryAfter,
                    })}
                </p>
            )}

            <div className="mt-8 flex flex-wrap gap-2">
                {actions.map((action, index) => {
                    const variant = index === 0 ? 'default' : 'outline';

                    switch (action) {
                        case 'login':
                            return loginUrl ? (
                                <Button key={action} variant={variant} asChild>
                                    <Link href={loginUrl}>
                                        <LogIn aria-hidden="true" />
                                        {t('Sign in')}
                                    </Link>
                                </Button>
                            ) : null;
                        case 'home':
                            // Not an instant visit: the server already picked the right
                            // destination, so nothing else can flash first (to-do N5).
                            return (
                                <Button key={action} variant={variant} asChild>
                                    <Link href={homeUrl}>
                                        <House aria-hidden="true" />
                                        {t('Go to home')}
                                    </Link>
                                </Button>
                            );
                        case 'back':
                            return (
                                <Button
                                    key={action}
                                    variant={variant}
                                    onClick={() => window.history.back()}
                                >
                                    <ArrowLeft aria-hidden="true" />
                                    {t('Go back')}
                                </Button>
                            );
                        case 'reload':
                            return (
                                <Button
                                    key={action}
                                    variant={variant}
                                    onClick={() => window.location.reload()}
                                >
                                    <RotateCw aria-hidden="true" />
                                    {t('Reload')}
                                </Button>
                            );
                    }
                })}
            </div>
        </section>
    );
}
