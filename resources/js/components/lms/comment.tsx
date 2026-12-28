import { Lock, MessageSquare, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ask } from '@/lib/ask';
import { formatRelative } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

export type CommentData = {
    id: number;
    author: string;
    body: string;
    at: string;
    visibility: 'public' | 'private';
    canDelete?: boolean;
};

/** Public and private comments look clearly different (COM-1). */
export function Comment({
    comment,
    onDelete,
}: {
    comment: CommentData;
    onDelete?: () => void;
}) {
    const t = useT();
    const isPrivate = comment.visibility === 'private';

    return (
        <article
            className={cn(
                'rounded-lg border p-3',
                isPrivate
                    ? 'border-private/20 bg-card'
                    : 'border-border bg-card',
            )}
        >
            <header className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-semibold">{comment.author}</span>
                <time dateTime={comment.at} className="text-muted-foreground">
                    {formatRelative(comment.at)}
                </time>
                <span
                    className={cn(
                        'ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold',
                        isPrivate
                            ? 'bg-private-soft text-private'
                            : 'bg-secondary text-secondary-foreground',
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
                {comment.canDelete && onDelete && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="-my-1 hover:bg-destructive-soft"
                        aria-label={t('Delete comment')}
                        onClick={async () => {
                            if (
                                await ask({
                                    message: t(
                                        'Delete this comment? Everyone in the class will stop seeing it.',
                                    ),
                                    confirmLabel: t('Delete comment'),
                                    destructive: true,
                                })
                            ) {
                                onDelete();
                            }
                        }}
                    >
                        <Trash2
                            aria-hidden="true"
                            className="text-destructive"
                        />
                    </Button>
                )}
            </header>
            <p className="mt-1.5 text-sm whitespace-pre-line">{comment.body}</p>
        </article>
    );
}
