import { Link } from '@inertiajs/react';
import { ChevronRight, FileQuestion } from 'lucide-react';
import { DueDate } from '@/components/lms/due-date';
import {
    SubmissionFlag,
    SubmissionStatus,
} from '@/components/lms/submission-status';
import type { SubmissionState } from '@/components/lms/submission-status';

/** One assignment in a list: title, where it is from, due date, status (P1, P2). */
export function WorkItem({
    href,
    title,
    context,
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
    dueAt: string | null;
    state?: SubmissionState;
    late?: boolean;
    missing?: boolean;
    quiz?: boolean;
    trailing?: React.ReactNode;
}) {
    return (
        <li>
            <Link
                href={href}
                className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-accent"
            >
                <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex items-center gap-1.5 font-medium">
                        {quiz && (
                            <FileQuestion
                                aria-label="Quiz"
                                className="size-4 shrink-0 text-muted-foreground"
                            />
                        )}
                        <span className="truncate">{title}</span>
                    </p>
                    {context && (
                        <p className="truncate text-sm text-muted-foreground">
                            {context}
                        </p>
                    )}
                    {dueAt && <DueDate at={dueAt} />}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                    {state && <SubmissionStatus state={state} />}
                    {missing && <SubmissionFlag flag="missing" />}
                    {late && <SubmissionFlag flag="late" />}
                    {trailing}
                </div>
                <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                />
            </Link>
        </li>
    );
}
