import { Link } from '@inertiajs/react';
import { ChevronRight, FileQuestion, FileText } from 'lucide-react';
import { DueDate } from '@/components/lms/due-date';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';
import { useT } from '@/lib/i18n';

/*
 * One assignment in a list (P1, P2). Read left to right: what kind, title,
 * where from and when, then the state at the end of the row.
 */
export function WorkItem({
    href,
    title,
    context,
    badge,
    dueAt,
    state,
    late,
    missing,
    quiz,
    trailing,
}: {
    href: string;
    title: string;
    context?: string;
    /** Small label before the context, such as the institution. */
    badge?: React.ReactNode;
    dueAt: string | null;
    state?: SubmissionState;
    late?: boolean;
    missing?: boolean;
    quiz?: boolean;
    trailing?: React.ReactNode;
}) {
    const t = useT();
    const Icon = quiz ? FileQuestion : FileText;

    return (
        <li>
            <Link
                href={href}
                className="group flex items-center gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-accent/70 active:bg-accent sm:gap-4"
            >
                <span className="hidden size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground transition-colors group-hover:bg-primary-soft group-hover:text-primary-soft-foreground sm:flex">
                    <Icon
                        aria-label={quiz ? t('Quiz') : undefined}
                        className="size-5"
                    />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate font-semibold">{title}</p>
                    {(context || badge) && (
                        <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                            {badge}
                            {context && (
                                <span className="truncate">{context}</span>
                            )}
                        </p>
                    )}
                    {dueAt && <DueDate at={dueAt} />}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                    {state && <SubmissionStatus state={state} />}
                    {missing && <SubmissionFlag flag="missing" />}
                    {late && <SubmissionFlag flag="late" />}
                    {trailing}
                </div>
                <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
            </Link>
        </li>
    );
}
