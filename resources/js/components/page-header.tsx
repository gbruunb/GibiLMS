import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

/** Page title, one line of context, optional back link and actions. */
export function PageHeader({
    title,
    description,
    back,
    actions,
}: {
    title: string;
    description?: ReactNode;
    back?: { href: string; label: string };
    actions?: ReactNode;
}) {
    return (
        <header className="space-y-3">
            {back && (
                <Link
                    href={back.href}
                    className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    {back.label}
                </Link>
            )}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="text-2xl font-semibold">{title}</h1>
                    {description && (
                        <p className="mt-1 text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap gap-2">{actions}</div>
                )}
            </div>
        </header>
    );
}

/** Standard page padding and width for app pages. */
export function PageBody({ children }: { children: ReactNode }) {
    return (
        <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-6 sm:px-6">
            {children}
        </div>
    );
}
