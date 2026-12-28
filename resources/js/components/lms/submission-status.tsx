import {
    Award,
    Circle,
    CircleAlert,
    CircleCheck,
    CircleSlash,
    Clock,
    Undo2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

export type SubmissionState =
    | 'not_submitted'
    | 'submitted'
    | 'graded'
    | 'returned'
    | 'excused';

type Look = { label: string; icon: LucideIcon; className: string };

// Text, icon and color together: color is never the only signal (spec UX rules).
const STATES: Record<SubmissionState, Look> = {
    not_submitted: {
        label: 'Not submitted',
        icon: Circle,
        className: 'bg-status-todo-soft text-status-todo',
    },
    submitted: {
        label: 'Submitted',
        icon: CircleCheck,
        className: 'bg-status-submitted-soft text-status-submitted',
    },
    graded: {
        label: 'Graded',
        icon: Award,
        className: 'bg-status-graded-soft text-status-graded',
    },
    returned: {
        label: 'Returned for revision',
        icon: Undo2,
        className: 'bg-status-returned-soft text-status-returned',
    },
    excused: {
        label: 'Excused',
        icon: CircleSlash,
        className: 'bg-status-excused-soft text-status-excused',
    },
};

const FLAGS = {
    late: {
        label: 'Late',
        icon: Clock,
        className: 'border-status-late/30 bg-status-late-soft text-status-late',
    },
    missing: {
        label: 'Missing',
        icon: CircleAlert,
        className:
            'border-status-missing/30 bg-status-missing-soft text-status-missing',
    },
} satisfies Record<string, Look>;

export function SubmissionStatus({
    state,
    className,
}: {
    state: SubmissionState;
    className?: string;
}) {
    const t = useT();
    const { label, icon: Icon, className: look } = STATES[state];

    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap',
                look,
                className,
            )}
        >
            <Icon aria-hidden="true" className="size-3.5" />
            {t(label)}
        </span>
    );
}

/** Late and missing are flags computed from the due date, not states. */
export function SubmissionFlag({ flag }: { flag: keyof typeof FLAGS }) {
    const t = useT();
    const { label, icon: Icon, className } = FLAGS[flag];

    return (
        <span
            className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap',
                className,
            )}
        >
            <Icon aria-hidden="true" className="size-3.5" />
            {t(label)}
        </span>
    );
}
