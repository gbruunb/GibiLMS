import { usePage } from '@inertiajs/react';

/**
 * Builds /u/{slug}/... URLs for the current institution (TEN-4).
 */
export function useInstitutionPath(): (path: string) => string {
    const { currentInstitution } = usePage().props;

    return (path: string) => {
        const base = `/u/${currentInstitution?.slug ?? ''}`;
        const rest = path.replace(/^\//, '');

        // path('') is the institution root, without a trailing slash: callers
        // append "/uploads" and the like (UAT-CNT-03 got "u/test-u//uploads").
        return rest ? `${base}/${rest}` : base;
    };
}
