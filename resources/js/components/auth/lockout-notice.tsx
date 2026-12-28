import { router } from '@inertiajs/react';
import { Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '@/lib/i18n';

const KEY = 'gibilms.login.lockout-until';

function readUntil(): number {
    try {
        return Number(sessionStorage.getItem(KEY) ?? 0);
    } catch {
        return 0;
    }
}

function writeUntil(until: number): void {
    try {
        if (until > 0) {
            sessionStorage.setItem(KEY, String(until));
        } else {
            sessionStorage.removeItem(KEY);
        }
    } catch {
        // Storage can be blocked; the countdown still works for this page view.
    }
}

/**
 * Seconds left before the next sign-in attempt is allowed. The server sends
 * the wait as a flash value instead of a 429 page (AUTH-02 feedback); a reload
 * keeps the countdown through sessionStorage.
 */
export function useLockout(): number {
    const [until, setUntil] = useState(readUntil);
    const [now, setNow] = useState(() => Date.now());

    useEffect(
        () =>
            router.on('flash', (event) => {
                const seconds = Number(
                    (event as CustomEvent).detail?.flash?.lockout ?? 0,
                );

                if (seconds > 0) {
                    const next = Date.now() + seconds * 1000;
                    writeUntil(next);
                    setUntil(next);
                    setNow(Date.now());
                }
            }),
        [],
    );

    const left = Math.max(0, Math.ceil((until - now) / 1000));

    useEffect(() => {
        if (left <= 0) {
            if (until > 0) {
                writeUntil(0);
            }

            return;
        }

        const id = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(id);
    }, [left, until]);

    return left;
}

/** Card above the form with a live countdown. */
export function LockoutNotice({ seconds }: { seconds: number }) {
    const t = useT();

    if (seconds <= 0) {
        return null;
    }

    const mm = Math.floor(seconds / 60);
    const ss = String(seconds % 60).padStart(2, '0');

    return (
        <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-4 rounded-xl border border-status-returned/30 bg-status-returned-soft p-4"
        >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-card text-status-returned">
                <Timer aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="font-semibold text-status-returned">
                    {t('Too many sign-in attempts')}
                </p>
                <p className="text-sm text-foreground/80">
                    {t('Try again when the timer reaches zero.')}
                </p>
            </div>
            <span
                className="tabular text-2xl font-semibold text-status-returned"
                aria-label={t(':seconds seconds left', { seconds })}
            >
                {mm}:{ss}
            </span>
        </div>
    );
}
