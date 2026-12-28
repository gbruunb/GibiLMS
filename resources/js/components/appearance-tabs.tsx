import type { LucideIcon } from 'lucide-react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { HTMLAttributes } from 'react';
import type { Appearance } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Choice cards for the theme: what you pick is what you see. */
export default function AppearanceToggleTab({
    className = '',
    ...props
}: HTMLAttributes<HTMLDivElement>) {
    const t = useT();
    const { appearance, updateAppearance } = useAppearance();

    const tabs: { value: Appearance; icon: LucideIcon; label: string }[] = [
        { value: 'light', icon: Sun, label: t('Light') },
        { value: 'dark', icon: Moon, label: t('Dark') },
        { value: 'system', icon: Monitor, label: t('Same as device') },
    ];

    return (
        <div
            role="radiogroup"
            aria-label={t('Appearance')}
            className={cn('grid gap-2 sm:grid-cols-3', className)}
            {...props}
        >
            {tabs.map(({ value, icon: Icon, label }) => {
                const active = appearance === value;

                return (
                    <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => updateAppearance(value)}
                        className={cn(
                            'flex items-center gap-3 rounded-lg border p-3 text-left text-sm font-semibold transition-[border-color,background-color,transform] duration-150 active:scale-[0.98]',
                            active
                                ? 'border-primary bg-primary-soft text-primary-soft-foreground'
                                : 'bg-card hover:border-primary/40 hover:bg-accent/60',
                        )}
                    >
                        <span
                            className={cn(
                                'flex size-9 items-center justify-center rounded-lg',
                                active
                                    ? 'bg-card text-primary'
                                    : 'bg-secondary text-muted-foreground',
                            )}
                        >
                            <Icon aria-hidden="true" className="size-4" />
                        </span>
                        {label}
                    </button>
                );
            })}
        </div>
    );
}
