import { usePage } from '@inertiajs/react';

/**
 * Builds /u/{slug}/... URLs for the current institution (TEN-4).
 */
export function useInstitutionPath(): (path: string) => string {
    const { currentInstitution } = usePage().props;

    return (path: string) =>
        `/u/${currentInstitution?.slug ?? ''}/${path.replace(/^\//, '')}`;
}
