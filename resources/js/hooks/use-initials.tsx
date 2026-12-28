import { useCallback } from 'react';

export type GetInitialsFn = (fullName: string) => string;

// Thai vowels written before the consonant (เ แ โ ใ ไ): the initial is the consonant after them.
const THAI_LEADING_VOWELS = /^[\u0E40-\u0E44]/u;

function getInitial(name: string): string {
    const chars = Array.from(name);

    return (
        (THAI_LEADING_VOWELS.test(chars[0] ?? '') ? chars[1] : chars[0]) ?? ''
    );
}

export function useInitials(): GetInitialsFn {
    return useCallback((fullName: string): string => {
        const names = fullName.trim().split(/\s+/u).filter(Boolean);

        if (names.length === 0) {
            return '';
        }

        if (names.length === 1) {
            return getInitial(names[0]).toUpperCase();
        }

        const firstInitial = getInitial(names[0]);
        const lastInitial = getInitial(names[names.length - 1]);

        return `${firstInitial}${lastInitial}`.toUpperCase();
    }, []);
}
