import { Moon, Sun } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useAppearance } from '@/hooks/use-appearance';
import { useT } from '@/lib/i18n';

/**
 * Switches between light and dark with a circular reveal from the button.
 * "System" stays available on the appearance settings page.
 */
export function ThemeToggle({ className }: { className?: string }) {
    const t = useT();
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const isDark = resolvedAppearance === 'dark';
    const label = isDark ? t('Switch to light mode') : t('Switch to dark mode');

    const toggle = (event: MouseEvent<HTMLButtonElement>) => {
        // Keyboard activation reports 0,0, so fall back to the button centre.
        const rect = event.currentTarget.getBoundingClientRect();
        const fromPointer = event.clientX !== 0 || event.clientY !== 0;

        updateAppearance(isDark ? 'light' : 'dark', {
            x: fromPointer ? event.clientX : rect.left + rect.width / 2,
            y: fromPointer ? event.clientY : rect.top + rect.height / 2,
        });
    };

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggle}
                    aria-label={label}
                    className={className}
                >
                    {isDark ? (
                        <Sun aria-hidden="true" className="size-5" />
                    ) : (
                        <Moon aria-hidden="true" className="size-5" />
                    )}
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}
