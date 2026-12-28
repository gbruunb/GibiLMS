import AppLogoIcon from '@/components/app-logo-icon';
import { ThemeToggle } from '@/components/theme-toggle';

/** Minimal header for pages outside the app shell (errors, dev pages). */
export function BareHeader({ name }: { name: string }) {
    return (
        <header className="flex items-center justify-between px-4 py-3 sm:px-6">
            <span className="inline-flex items-center gap-2 font-semibold">
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <AppLogoIcon className="size-5" />
                </span>
                {name}
            </span>
            <ThemeToggle />
        </header>
    );
}
