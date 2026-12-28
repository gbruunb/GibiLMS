import type { Method, RequestPayload } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import { useSyncExternalStore } from 'react';

/*
 * Password confirmation is a dialog, not a page. When an action needs a fresh
 * password, the server sends the user back with a `confirmPassword` flash
 * (FortifyServiceProvider) and this store opens the dialog. After a correct
 * password the visit that needed it runs again; cancel leaves the user where
 * they are.
 */
type Visit = { url: string; method: Method; data: RequestPayload };
// withGoogle: the account has no password (signed up with Google), so the
// dialog confirms with Google instead (GoogleController::confirm).
type State = { open: boolean; retry: Visit | null; withGoogle: boolean };

let state: State = { open: false, retry: null, withGoogle: false };
let lastVisit: Visit | null = null;
const listeners = new Set<() => void>();

function emit(next: State): void {
    state = next;
    listeners.forEach((listener) => listener());
}

// Registered when the app starts so the flash on a full page load is not missed.
router.on('before', (event) => {
    const visit = event.detail.visit;

    if (!visit.prefetch) {
        lastVisit = {
            url: visit.url.href,
            method: visit.method,
            data: visit.data,
        };
    }
});

router.on('flash', (event) => {
    const request = event.detail.flash?.confirmPassword as
        | { retry?: string | null; withGoogle?: boolean }
        | undefined;

    if (!request) {
        return;
    }

    // An in-app visit is retried as it was (method and data); after a full
    // page load there is only the address the server remembered.
    const retry =
        lastVisit ??
        (request.retry
            ? { url: request.retry, method: 'get', data: {} }
            : null);

    lastVisit = null;
    emit({ open: true, retry, withGoogle: request.withGoogle === true });
});

export const confirmPassword = {
    cancel: () => emit({ open: false, retry: null, withGoogle: false }),
    confirmed: () => {
        const retry = state.retry;

        emit({ open: false, retry: null, withGoogle: false });

        if (retry) {
            router.visit(retry.url, {
                method: retry.method,
                data: retry.data,
                preserveScroll: true,
            });
        }
    },
};

export function useConfirmPassword(): State {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => state,
        () => state,
    );
}
