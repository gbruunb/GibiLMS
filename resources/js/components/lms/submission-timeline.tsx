import { SubmissionStatus } from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { formatDateTime } from '@/lib/datetime';
import { useT } from '@/lib/i18n';

export type TimelineEvent = {
    id: number;
    toState: SubmissionState;
    actor: string;
    at: string;
    reason?: string | null;
};

/** Every state change with who, when and why (P1). Newest first. */
export function SubmissionTimeline({ events }: { events: TimelineEvent[] }) {
    const t = useT();

    return (
        <ol className="relative space-y-4 border-l-2 border-border pl-5">
            {events.map((event) => (
                <li key={event.id} className="relative">
                    <span
                        aria-hidden="true"
                        className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-card bg-primary"
                    />
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <SubmissionStatus state={event.toState} />
                        <time
                            dateTime={event.at}
                            className="tabular text-sm text-muted-foreground"
                        >
                            {formatDateTime(event.at)}
                        </time>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {t('By :name', { name: event.actor })}
                    </p>
                    {event.reason && (
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            {t('Reason: :reason', { reason: event.reason })}
                        </p>
                    )}
                </li>
            ))}
        </ol>
    );
}
