import { createInertiaApp, router } from '@inertiajs/react';
import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
// Side effect: keeps tabs on the signed-in account (Back after switching).
import '@/lib/account-sync';
import { rememberTranslations } from '@/lib/i18n';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

// Pages are bundled up front (eager) so the first render needs no network
// round trip. With the scripts render-blocking (AppServiceProvider) and the
// synchronous render in setup, a full page load paints the finished page
// instead of an empty one first (UAT AUTH-04). Costs about 100 KB gzip on the
// first visit; later page changes need no chunk download.
const pages = import.meta.glob<{ default: never }>('./pages/**/*.tsx', {
    eager: true,
});

void createInertiaApp({
    resolve: (name) => pages[`./pages/${name}.tsx`],
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name.startsWith('errors/'):
            case name.startsWith('dev/'):
                return null;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    // Render the first page synchronously, before the browser paints.
    setup({ el, App, props }) {
        const root = createRoot(el!);

        flushSync(() =>
            root.render(
                <StrictMode>
                    <TooltipProvider delayDuration={0}>
                        <App {...props} />
                        <Toaster />
                    </TooltipProvider>
                </StrictMode>,
            ),
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();

// Keep <html lang> in step with the user's language after they switch it,
// so screen readers and date formatting follow (lib/datetime.ts).
router.on('navigate', (event) => {
    const props = (event as CustomEvent).detail?.page?.props;
    const locale = props?.locale;
    rememberTranslations(props?.translations);

    if (typeof locale === 'string') {
        document.documentElement.lang = locale;
    }
});
