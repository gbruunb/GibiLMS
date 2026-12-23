import { usePage } from '@inertiajs/react';

export type Replacements = Record<string, string | number>;

/**
 * Translate an English source string with the dictionary shared by Laravel
 * (lang/th.json and lang/app/th.json). Placeholders use Laravel's :name style.
 */
export function translate(
    dictionary: Record<string, string> | undefined,
    key: string,
    replacements: Replacements = {},
): string {
    let text = dictionary?.[key] ?? key;

    for (const [name, value] of Object.entries(replacements)) {
        text = text.replaceAll(`:${name}`, String(value));
    }

    return text;
}

export function useT(): (key: string, replacements?: Replacements) => string {
    const { translations } = usePage().props;

    return (key, replacements) => translate(translations, key, replacements);
}

let latest: Record<string, string> | undefined;

/** Keeps the newest dictionary for code outside page context (toasts). */
export function rememberTranslations(
    dictionary: Record<string, string> | undefined,
): void {
    if (dictionary) {
        latest = dictionary;
    }
}

/** For components rendered outside the Inertia page, such as the toaster. */
export function tOutside(key: string, replacements: Replacements = {}): string {
    return translate(latest, key, replacements);
}
