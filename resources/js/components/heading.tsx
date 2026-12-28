/** Section title inside a page or settings panel. */
export default function Heading({
    title,
    description,
    variant = 'default',
}: {
    title: string;
    description?: string;
    variant?: 'default' | 'small';
}) {
    return (
        <header
            className={variant === 'small' ? 'space-y-1' : 'mb-6 space-y-1'}
        >
            <h2
                className={
                    variant === 'small'
                        ? 'text-lg font-semibold'
                        : 'text-xl font-semibold'
                }
            >
                {title}
            </h2>
            {description && (
                <p className="max-w-prose text-sm text-muted-foreground">
                    {description}
                </p>
            )}
        </header>
    );
}
