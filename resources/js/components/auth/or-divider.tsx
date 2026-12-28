/** "or" between two ways of doing the same thing. */
export function OrDivider({ label }: { label: string }) {
    return (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            {label}
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
        </div>
    );
}
