import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/*
 * The first thing on every page, read top-left first: where you are (eyebrow),
 * what this is (title), one line of context, then the main actions on the
 * right where the eye ends the line (docs/ux-review.md).
 */
export function PageHeader({
    title,
    description,
    eyebrow,
    back,
    actions,
    meta,
}: {
    title: string;
    description?: ReactNode;
    /** Small context above the title, such as course code or a badge. */
    eyebrow?: ReactNode;
    back?: { href: string; label: string };
    actions?: ReactNode;
    /** Badges or facts under the title. */
    meta?: ReactNode;
}) {
    return (
        <header className="space-y-3">
            {back && (
                <Link
                    href={back.href}
                    className="group inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft
                        aria-hidden="true"
                        className="size-4 transition-transform group-hover:-translate-x-0.5"
                    />
                    {back.label}
                </Link>
            )}
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <div className="min-w-0 space-y-1.5">
                    {eyebrow && (
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            {eyebrow}
                        </div>
                    )}
                    <h1 className="text-2xl font-semibold sm:text-3xl">
                        {title}
                    </h1>
                    {description && (
                        <p className="max-w-2xl text-muted-foreground">
                            {description}
                        </p>
                    )}
                    {meta && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {meta}
                        </div>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}
            </div>
        </header>
    );
}

/** Standard page padding and width for app pages. */
export function PageBody({
    children,
    width = 'default',
    className,
}: {
    children: ReactNode;
    width?: 'narrow' | 'default' | 'wide';
    className?: string;
}) {
    return (
        <div
            className={cn(
                'mx-auto w-full space-y-8 px-4 py-6 sm:px-6 lg:py-8',
                width === 'narrow' && 'max-w-3xl',
                width === 'default' && 'max-w-6xl',
                width === 'wide' && 'max-w-7xl',
                className,
            )}
        >
            {children}
        </div>
    );
}

/** A titled block inside a page: heading row with an optional action. */
export function Section({
    title,
    description,
    action,
    children,
    className,
    id,
}: {
    title: ReactNode;
    description?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
    id?: string;
}) {
    return (
        <section aria-labelledby={id} className={cn('space-y-4', className)}>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="space-y-0.5">
                    <h2 id={id} className="text-lg font-semibold">
                        {title}
                    </h2>
                    {description && (
                        <p className="text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {action}
            </div>
            {children}
        </section>
    );
}
