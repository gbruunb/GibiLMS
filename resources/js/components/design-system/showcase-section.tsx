import type { ReactNode } from 'react';

export function ShowcaseSection({
    id,
    title,
    description,
    children,
}: {
    id: string;
    title: string;
    description?: string;
    children: ReactNode;
}) {
    return (
        <section aria-labelledby={id} className="scroll-mt-6 py-10">
            <h2 id={id} className="text-xl font-semibold">
                {title}
            </h2>
            {description && (
                <p className="mt-1 max-w-prose text-sm text-muted-foreground">
                    {description}
                </p>
            )}
            <div className="mt-6">{children}</div>
        </section>
    );
}
