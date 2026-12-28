import type { Page } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import { tOutside } from '@/lib/i18n';
import { notify } from '@/lib/notify';

/*
 * Keeps every tab on the account that is signed in now.
 *
 * Signing in as someone else in one tab changes the session for all tabs, but
 * a tab still shows (and its Back button restores) pages of the old account.
 * Each tab writes the signed-in user id to localStorage, which all tabs share.
 *
 * Once a tab knows the account changed, it stops restoring pages from its
 * history: Back asks the server for the page instead, with a header that makes
 * the server send the user to their own home page when this account may not
 * open it (RenderErrorPage). The old page is never drawn, so nothing flashes.
 */
const KEY = 'gibilms.account';
const HEADER = 'X-Account-Changed';

// The user the page on screen belongs to.
let shown = '';

/*
 * Per tab, kept across full page loads (sign out and in reloads the page):
 * the last signed-in user it showed, and whether it has seen another account
 * since, which means its history holds pages of the old one.
 */
const TAB_KEY = 'gibilms.tab-account';

type TabState = { lastUser: string; switched: boolean };

function tabState(): TabState {
    try {
        return {
            lastUser: '',
            switched: false,
            ...JSON.parse(sessionStorage.getItem(TAB_KEY) ?? '{}'),
        };
    } catch {
        return { lastUser: '', switched: false };
    }
}

function saveTabState(next: TabState): void {
    try {
        sessionStorage.setItem(TAB_KEY, JSON.stringify(next));
    } catch {
        // Blocked storage: Back may show the old page once.
    }
}

function markSwitched(): void {
    saveTabState({ ...tabState(), switched: true });
}

function userIdOf(page: Page): string {
    const user = (page.props.auth as { user?: { id: number } | null })?.user;

    return user ? String(user.id) : '';
}

function stored(): string | null {
    try {
        return localStorage.getItem(KEY);
    } catch {
        return null;
    }
}

function remember(id: string): void {
    try {
        localStorage.setItem(KEY, id);
    } catch {
        // Private mode or blocked storage: tabs just do not sync.
    }
}

function fetchFresh(): void {
    router.visit(window.location.href, {
        replace: true,
        preserveScroll: true,
        headers: { [HEADER]: '1' },
    });
}

// Registered before Inertia starts, so this runs before it restores a page.
window.addEventListener('popstate', (event) => {
    const current = stored();

    if (current !== null && current !== shown) {
        markSwitched();
    }

    if (tabState().switched && event.state?.page) {
        event.stopImmediatePropagation();
        fetchFresh();
    }
});

// Links and forms in a tab that switched accounts carry the header too, so a
// page of the old account sends the user home instead of an error page.
router.on('before', (event) => {
    const visit = (event as CustomEvent).detail.visit;

    if (tabState().switched && visit.method === 'get') {
        visit.headers = { ...visit.headers, [HEADER]: '1' };
    }
});

router.on('navigate', (event) => {
    const { page, type } = (event as CustomEvent).detail as {
        page: Page;
        type: string;
    };
    const id = userIdOf(page);
    const tab = tabState();

    // Signed out and in as someone else in this same tab.
    if (id !== '' && tab.lastUser !== '' && id !== tab.lastUser) {
        tab.switched = true;
    }

    if (id !== '') {
        tab.lastUser = id;
    }

    saveTabState(tab);
    shown = id;
    remember(id);

    // Back across a full page load (or Refresh) lands on the server's error
    // page for a page of the old account: go home instead.
    const navigation = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;

    if (
        type === 'initial' &&
        tab.switched &&
        (navigation?.type === 'back_forward' ||
            navigation?.type === 'reload') &&
        page.component.startsWith('errors/')
    ) {
        notify.warning(
            tOutside(
                'The account you use now cannot open that page, so you are on your home page.',
            ),
        );
        router.visit('/', { replace: true });
    }
});

// Another tab signed in as someone else.
window.addEventListener('storage', (event) => {
    if (event.key !== KEY || event.newValue === null) {
        return;
    }

    // Signed out elsewhere (empty): the next action here asks to sign in.
    if (event.newValue !== '' && event.newValue !== shown) {
        markSwitched();
        notify.info(
            tOutside('You signed in with another account in another tab.'),
        );
        fetchFresh();
    }
});
