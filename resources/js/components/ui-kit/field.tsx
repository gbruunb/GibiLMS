import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** Label, control, hint and error in one consistent stack. */
export function Field({
    label,
    htmlFor,
    hint,
    error,
    optional,
    action,
    children,
    className,
}: {
    label: ReactNode;
    htmlFor?: string;
    hint?: ReactNode;
    error?: string;
    optional?: string;
    /** Small link on the label row, such as "Forgot password?". */
    action?: ReactNode;
    children: ReactNode;
    className?: string;
}) {
    return (
        // content-start: next to a taller field (one showing an error), the
        // label and control stay at the top instead of spreading out.
        // Selects fill the field like inputs do, so a row of fields lines up.
        <div
            className={cn(
                'grid content-start gap-1.5 [&_[data-slot=select-trigger]]:w-full',
                className,
            )}
        >
            <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor={htmlFor}>
                    {label}
                    {optional && (
                        <span className="ml-1 font-normal text-muted-foreground">
                            ({optional})
                        </span>
                    )}
                </Label>
                {action}
            </div>
            {children}
            {hint && !error && (
                <p className="text-xs text-muted-foreground">{hint}</p>
            )}
            <InputError message={error} />
        </div>
    );
}
