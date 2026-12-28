import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * A read-only radio (one answer) or checkbox (several answers) for pages that
 * show a quiz instead of taking it: preview, review and grading. Looks like
 * the real controls so the question type reads the same everywhere.
 */
export function ChoiceMark({
    multiple,
    selected = false,
}: {
    multiple: boolean;
    selected?: boolean;
}) {
    return multiple ? (
        <span
            aria-hidden="true"
            className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input shadow-xs',
                selected && 'border-primary bg-primary text-primary-foreground',
            )}
        >
            {selected && <CheckIcon className="size-3.5" />}
        </span>
    ) : (
        <span
            aria-hidden="true"
            className={cn(
                'flex size-4 shrink-0 items-center justify-center rounded-full border border-input shadow-xs',
                selected && 'border-primary',
            )}
        >
            {selected && <span className="size-2 rounded-full bg-primary" />}
        </span>
    );
}
