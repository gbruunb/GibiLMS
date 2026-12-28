import { csrfToken } from '@/lib/upload';

export type SaveState = 'saved' | 'saving' | 'error' | 'unsaved';

const FIRST_RETRY_MS = 2000;
const MAX_RETRY_MS = 30_000;
const TIMEOUT_MS = 20_000;

/**
 * Saves quiz answers one request at a time per question, always ending on the
 * latest answer, and keeps trying by itself after a failure (QUIZ-4). A lost
 * connection must not need another click, or keep Submit switched off.
 */
export function createAutosaver({
    url,
    onState,
    onRefused,
}: {
    url: string;
    onState: (questionId: number, state: SaveState) => void;
    /** The server no longer takes answers for this attempt: time is up. */
    onRefused: () => void;
}) {
    const queued = new Map<number, unknown>();
    const sending = new Set<number>();
    const debounces = new Map<number, number>();
    let retryTimer: number | undefined;
    let failures = 0;

    const send = async (questionId: number): Promise<void> => {
        if (sending.has(questionId) || !queued.has(questionId)) {
            return;
        }

        const answer = queued.get(questionId);
        sending.add(questionId);
        onState(questionId, 'saving');
        let saved = false;

        try {
            const response = await fetch(url, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': csrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({ question_id: questionId, answer }),
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });

            if (response.status === 422) {
                queued.clear();
                onRefused();

                return;
            }

            saved = response.ok;
        } catch {
            // Offline or timed out: tried again below.
        } finally {
            sending.delete(questionId);
        }

        if (!saved) {
            onState(questionId, 'error');
            retryLater();

            return;
        }

        failures = 0;

        if (queued.get(questionId) === answer) {
            queued.delete(questionId);
            onState(questionId, 'saved');
        } else {
            // Changed while this was on its way: send the newer answer.
            void send(questionId);
        }
    };

    const sendAll = () => {
        window.clearTimeout(retryTimer);
        retryTimer = undefined;
        [...queued.keys()].forEach((id) => void send(id));
    };

    const retryLater = () => {
        if (retryTimer !== undefined) {
            return;
        }

        const wait = Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** failures);
        failures += 1;
        retryTimer = window.setTimeout(sendAll, wait);
    };

    const online = () => {
        failures = 0;
        sendAll();
    };

    return {
        change(questionId: number, answer: unknown, delayMs = 0) {
            queued.set(questionId, answer);
            onState(questionId, 'unsaved');
            window.clearTimeout(debounces.get(questionId));

            if (delayMs > 0) {
                debounces.set(
                    questionId,
                    window.setTimeout(() => void send(questionId), delayMs),
                );
            } else {
                void send(questionId);
            }
        },
        /** Retries as soon as the browser is back online; returns the clean-up. */
        listen() {
            window.addEventListener('online', online);

            return () => {
                window.removeEventListener('online', online);
                window.clearTimeout(retryTimer);
                retryTimer = undefined;
            };
        },
    };
}
