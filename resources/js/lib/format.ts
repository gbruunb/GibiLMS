/** "18.5" from "18.50"; null stays a dash. */
export function formatPoints(
    value: string | number | null | undefined,
): string {
    if (value === null || value === undefined || value === '') {
        return '-';
    }

    return String(Number(value));
}
