import { Lock, MessageSquare } from 'lucide-react';
import { formatRelative } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

export type CommentData = {
    id: number;
    author: string;
    body: string;
    at: string;
    visibility: 'public' | 'private';
};

/** Public and private comments look clearly different (COM-1). */
export function Comment({ comment }: { comment: CommentData }) {
    const t = useT();
    const isPrivate = comment.visibility === 'private';

    return (
        <article
            className={cn(
                'rounded-lg p-4',
                isPrivate ? 'bg-private-soft' : 'bg-muted',
            )}
        >
            <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-medium">{comment.author}</span>
                <time dateTime={comment.at} className="text-muted-foreground">
                    {formatRelative(comment.at)}
                </time>
                <span
                    className={cn(
                        'ml-auto inline-flex items-center gap-1',
                        isPrivate ? 'text-private' : 'text-muted-foreground',
                    )}
                >
                    {isPrivate ? (
                        <Lock aria-hidden="true" className="size-3.5" />
                    ) : (
                        <MessageSquare
                            aria-hidden="true"
                            className="size-3.5"
                        />
                    )}
                    {isPrivate ? t('Private') : t('Visible to the class')}
                </span>
            </header>
            <p className="mt-2 text-sm whitespace-pre-line">{comment.body}</p>
        </article>
    );
}
