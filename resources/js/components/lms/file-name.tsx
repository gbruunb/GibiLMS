import { cn } from '@/lib/utils';

/** Splits `report.final.pdf` into `report.final` and `.pdf` (no extension: all base). */
export function splitFileName(name: string): { base: string; ext: string } {
    const dot = name.lastIndexOf('.');

    // A dot at the start (".env") or a long tail is not an extension.
    if (dot <= 0 || name.length - dot > 10) {
        return { base: name, ext: '' };
    }

    return { base: name.slice(0, dot), ext: name.slice(dot) };
}

/**
 * A file name on one line: a long name is cut in the middle with "..." and
 * always ends with its extension, so `.pdf` or `.docx` stays visible. The
 * parent must let it shrink (`min-w-0` on a flex or grid child).
 */
export function FileName({
    name,
    className,
}: {
    name: string;
    className?: string;
}) {
    const { base, ext } = splitFileName(name);

    return (
        <span title={name} className={cn('flex min-w-0', className)}>
            <span className="truncate">{base}</span>
            {ext && <span className="shrink-0">{ext}</span>}
        </span>
    );
}

/** The same idea for plain text (inside a sentence): `long-na...me.pdf`. */
export function shortFileName(name: string, max = 40): string {
    if (name.length <= max) {
        return name;
    }

    const { base, ext } = splitFileName(name);
    const keep = Math.max(max - ext.length - 3, 8);

    return `${base.slice(0, keep)}...${ext}`;
}
