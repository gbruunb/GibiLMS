/**
 * Dates are stored in UTC and always shown in Thai time (spec: UX rules).
 * th-TH formats years in the Buddhist era, which is what Thai users expect.
 */
const TIME_ZONE = 'Asia/Bangkok';

/** Follows the UI language; Thai uses the Buddhist era. */
function locale(): string {
    return typeof document !== 'undefined' &&
        document.documentElement.lang === 'en'
        ? 'en-GB'
        : 'th-TH';
}

const cache = new Map<
    string,
    { dateTime: Intl.DateTimeFormat; relative: Intl.RelativeTimeFormat }
>();

function formatters() {
    const key = locale();
    let entry = cache.get(key);

    if (!entry) {
        entry = {
            dateTime: new Intl.DateTimeFormat(key, {
                timeZone: TIME_ZONE,
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            }),
            relative: new Intl.RelativeTimeFormat(key, { numeric: 'auto' }),
        };
        cache.set(key, entry);
    }

    return entry;
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ['day', 86_400_000],
    ['hour', 3_600_000],
    ['minute', 60_000],
];

export function formatDateTime(value: string | Date): string {
    return formatters().dateTime.format(new Date(value));
}

/** "อีก 2 วัน", "3 ชั่วโมงที่ผ่านมา" */
export function formatRelative(
    value: string | Date,
    now: Date = new Date(),
): string {
    const diff = new Date(value).getTime() - now.getTime();

    for (const [unit, ms] of UNITS) {
        if (Math.abs(diff) >= ms || unit === 'minute') {
            return formatters().relative.format(Math.round(diff / ms), unit);
        }
    }

    return formatters().relative.format(0, 'minute');
}

/** "เลยกำหนดมา 5 ชั่วโมง" for a due date in the past. */
export function formatOverdue(
    value: string | Date,
    now: Date = new Date(),
): string {
    const diff = now.getTime() - new Date(value).getTime();
    const [unit, ms] =
        UNITS.find(([, size]) => diff >= size) ?? UNITS[UNITS.length - 1];
    const amount = Math.max(1, Math.round(diff / ms));
    if (locale() === 'en-GB') {
        return `${amount} ${unit}${amount === 1 ? '' : 's'} overdue`;
    }

    const label = { day: 'วัน', hour: 'ชั่วโมง', minute: 'นาที' }[
        unit as 'day' | 'hour' | 'minute'
    ];

    return `เลยกำหนดมา ${amount} ${label}`;
}

export function formatFileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    const units = ['KB', 'MB', 'GB'];
    let size = bytes / 1024;
    let unit = 0;

    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit++;
    }

    return `${size.toFixed(size < 10 ? 1 : 0)} ${units[unit]}`;
}
