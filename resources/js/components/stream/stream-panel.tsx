import { router, useForm, usePoll } from '@inertiajs/react';
import {
    Megaphone,
    MessageSquare,
    MessagesSquare,
    ChevronDown,
    PenLine,
    Pin,
    PinOff,
    Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MarkdownEditor } from '@/components/markdown/markdown-editor';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import InputError from '@/components/input-error';
import { useInitials } from '@/hooks/use-initials';
import { ask } from '@/lib/ask';
import { formatRelative } from '@/lib/datetime';
import { useT } from '@/lib/i18n';
import { useInstitutionPath } from '@/lib/institution';
import { notify, notifyFirstError } from '@/lib/notify';
import { csrfToken } from '@/lib/upload';
import { cn } from '@/lib/utils';

export type Kind = 'announcement' | 'discussion';

export type StreamPost = {
    id: number;
    kind: Kind;
    html: string;
    pinned: boolean;
    author: string;
    at: string;
    mine: boolean;
    canDelete: boolean;
    replyCount: number;
    unread: boolean;
    newReplies: number;
};

export type Stream = {
    items: StreamPost[];
    unread: Record<Kind, number>;
    /** Posts loaded per tab, and whether each tab has older ones. */
    limit: number;
    more: Record<Kind, boolean>;
};

type Reply = {
    id: number;
    html: string;
    author: string;
    at: string;
    mine: boolean;
    canDelete: boolean;
};
type Thread = {
    post: Omit<StreamPost, 'replyCount' | 'unread' | 'newReplies'>;
    replies: Reply[];
    canReply: boolean;
};

async function api<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': csrfToken(),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw Object.assign(new Error('request failed'), {
            status: response.status,
            data,
        });
    }

    return data as T;
}

const OLDER_STEP = 30;
const NO_UNREAD: Record<Kind, number> = { announcement: 0, discussion: 0 };

/**
 * Unread counts for the section's tabs. New posts and replies arrive every
 * 30 seconds without a reload; the list on screen counts as seen.
 */
export function useStreamUnread(
    sectionId: number,
    stream: Stream | undefined,
    active: Kind | null,
): Record<Kind, number> {
    const path = useInstitutionPath();
    const [unread, setUnread] = useState(stream?.unread ?? NO_UNREAD);

    usePoll(30000, { only: ['stream'] });

    useEffect(() => {
        if (stream) {
            setUnread(stream.unread);
        }
    }, [stream]);

    useEffect(() => {
        if (
            !stream ||
            active === null ||
            !stream.items.some((i) => i.kind === active && i.unread)
        ) {
            return;
        }

        api<Record<Kind, number>>(
            path(`sections/${sectionId}/stream/read`),
            'POST',
            { kind: active, posts: stream.limit },
        )
            .then(setUnread)
            .catch(() => {});
    }, [active, stream, sectionId, path]);

    return unread;
}

/**
 * One tab of the section stream (ANN-1, P7), all on the page: a composer that
 * opens in place, posts in Markdown, and each discussion's replies opening
 * right under it.
 */
export function StreamFeed({
    sectionId,
    stream,
    kind,
    canPost,
    canModerate,
    onPosted,
}: {
    sectionId: number;
    stream: Stream;
    kind: Kind;
    canPost: boolean;
    canModerate: boolean;
    /** Where the new post went, so the page can show that tab. */
    onPosted: (kind: Kind) => void;
}) {
    const t = useT();
    const posts = stream.items.filter((i) => i.kind === kind);
    const [loading, setLoading] = useState(false);
    // The count goes in the address, so the 30-second refresh keeps it.
    const showOlder = () =>
        router.reload({
            only: ['stream'],
            data: { posts: stream.limit + OLDER_STEP },
            onStart: () => setLoading(true),
            onFinish: () => setLoading(false),
        });
    // Students write in Discussion only; teaching staff in both.
    const canWriteHere = kind === 'discussion' || canPost;

    return (
        <div className="space-y-4">
            {canWriteHere && (
                <Composer
                    sectionId={sectionId}
                    kind={kind}
                    canPost={canPost}
                    onPosted={onPosted}
                />
            )}

            {posts.length === 0 ? (
                <p className="rounded-xl border border-dashed bg-card px-4 py-10 text-center text-sm text-muted-foreground">
                    {kind === 'announcement'
                        ? t('No announcements yet.')
                        : t('No discussion yet.')}
                </p>
            ) : (
                <ul className="space-y-3">
                    {posts.map((post) => (
                        <li key={post.id}>
                            <PostCard post={post} canModerate={canModerate} />
                        </li>
                    ))}
                </ul>
            )}
            {stream.more[kind] && (
                <div className="flex justify-center">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={showOlder}
                        disabled={loading}
                    >
                        <ChevronDown aria-hidden="true" />
                        {t('Show older posts')}
                    </Button>
                </div>
            )}
        </div>
    );
}

/** A prompt that opens into the editor in place. */
function Composer({
    sectionId,
    kind,
    canPost,
    onPosted,
}: {
    sectionId: number;
    kind: Kind;
    canPost: boolean;
    onPosted: (kind: Kind) => void;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [open, setOpen] = useState(false);
    const form = useForm({ body: '', kind: kind as Kind, pinned: false });

    useEffect(() => {
        form.setData('kind', kind);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kind]);

    const prompt =
        kind === 'announcement'
            ? t('Write an announcement')
            : canPost
              ? t('Start a discussion')
              : t('Ask the class a question');

    const submit = () => {
        if (form.processing || form.data.body.trim() === '') {
            return;
        }

        const posted: Kind = canPost ? form.data.kind : 'discussion';
        form.post(path(`sections/${sectionId}/announcements`), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                setOpen(false);
                onPosted(posted);
            },
            onError: notifyFirstError,
        });
    };

    if (!open) {
        return (
            <button
                type="button"
                onClick={() => setOpen(true)}
                className="flex w-full items-center gap-3 rounded-xl border bg-card px-4 py-3.5 text-left text-sm text-muted-foreground shadow-xs transition-colors hover:border-muted-foreground hover:text-foreground"
            >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-soft-foreground">
                    <PenLine aria-hidden="true" className="size-4" />
                </span>
                {prompt}
            </button>
        );
    }

    return (
        <section
            aria-label={prompt}
            className="space-y-3 rounded-xl border bg-card p-4 shadow-xs"
        >
            {canPost && (
                <div className="flex flex-wrap items-center gap-3">
                    <ToggleGroup
                        type="single"
                        size="sm"
                        variant="outline"
                        value={form.data.kind}
                        onValueChange={(v) =>
                            v && form.setData('kind', v as Kind)
                        }
                        aria-label={t('Post type')}
                    >
                        <ToggleGroupItem value="announcement">
                            <Megaphone aria-hidden="true" />
                            {t('Announcement')}
                        </ToggleGroupItem>
                        <ToggleGroupItem value="discussion">
                            <MessagesSquare aria-hidden="true" />
                            {t('Discussion')}
                        </ToggleGroupItem>
                    </ToggleGroup>
                    {form.data.kind === 'announcement' && (
                        <label className="flex items-center gap-2 text-sm">
                            <Switch
                                checked={form.data.pinned}
                                onCheckedChange={(v) =>
                                    form.setData('pinned', v)
                                }
                            />
                            {t('Pin to the top')}
                        </label>
                    )}
                </div>
            )}
            <div className="grid gap-1.5">
                <MarkdownEditor
                    id={`post-body-${kind}`}
                    uploadBase={path('')}
                    value={form.data.body}
                    onChange={(v) => form.setData('body', v)}
                    placeholder={prompt}
                    invalid={!!form.errors.body}
                    minRows={5}
                    autoFocus
                    onSubmitShortcut={submit}
                />
                <InputError message={form.errors.body} />
            </div>
            <div className="flex justify-end gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                        form.reset();
                        setOpen(false);
                    }}
                >
                    {t('Cancel')}
                </Button>
                <Button
                    type="button"
                    onClick={submit}
                    disabled={form.processing || form.data.body.trim() === ''}
                    title="Ctrl/⌘ + Enter"
                >
                    {t('Post')}
                </Button>
            </div>
        </section>
    );
}

function PostCard({
    post,
    canModerate,
}: {
    post: StreamPost;
    canModerate: boolean;
}) {
    const t = useT();
    const path = useInstitutionPath();
    const [repliesOpen, setRepliesOpen] = useState(false);

    return (
        <article
            className={cn(
                'rounded-xl border bg-card p-4 shadow-xs',
                post.pinned && 'border-primary/30 bg-primary-soft/50',
            )}
        >
            <header className="flex items-start gap-2">
                <PostMeta
                    author={post.author}
                    at={post.at}
                    unread={post.unread}
                    pinned={post.pinned}
                />
                <div className="ml-auto flex shrink-0 gap-0.5">
                    {canModerate && post.kind === 'announcement' && (
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={post.pinned ? t('Unpin') : t('Pin')}
                            aria-pressed={post.pinned}
                            onClick={() =>
                                router.patch(
                                    path(`announcements/${post.id}`),
                                    { pinned: !post.pinned },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            {post.pinned ? (
                                <PinOff aria-hidden="true" />
                            ) : (
                                <Pin aria-hidden="true" />
                            )}
                        </Button>
                    )}
                    {post.canDelete && (
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t('Delete post')}
                            className="hover:bg-destructive-soft"
                            onClick={async () =>
                                (await ask({
                                    message: t('Delete this post?'),
                                    confirmLabel: t('Delete post'),
                                    destructive: true,
                                })) &&
                                router.delete(
                                    path(`announcements/${post.id}`),
                                    {
                                        preserveScroll: true,
                                    },
                                )
                            }
                        >
                            <Trash2
                                aria-hidden="true"
                                className="text-destructive"
                            />
                        </Button>
                    )}
                </div>
            </header>
            <div
                className="markdown mt-3"
                // Server-rendered, escaped Markdown (App\Support\Markdown).
                dangerouslySetInnerHTML={{ __html: post.html }}
            />
            {post.kind === 'discussion' && (
                <div className="mt-3 border-t pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="-ml-2"
                            aria-expanded={repliesOpen}
                            onClick={() => {
                                if (repliesOpen) {
                                    // Counts and "new" marks catch up when closing.
                                    router.reload({ only: ['stream'] });
                                }

                                setRepliesOpen(!repliesOpen);
                            }}
                        >
                            <MessageSquare aria-hidden="true" />
                            {post.replyCount > 0
                                ? t(':count replies', {
                                      count: post.replyCount,
                                  })
                                : t('Reply')}
                            <ChevronDown
                                aria-hidden="true"
                                className={cn(
                                    'size-4 transition-transform',
                                    repliesOpen && 'rotate-180',
                                )}
                            />
                        </Button>
                        {post.newReplies > 0 && !repliesOpen && (
                            <Badge size="sm">
                                {t(':count new', { count: post.newReplies })}
                            </Badge>
                        )}
                    </div>
                    {repliesOpen && <Replies postId={post.id} />}
                </div>
            )}
        </article>
    );
}

/** A discussion's replies and the reply box, under the post. Opening reads them. */
function Replies({ postId }: { postId: number }) {
    const t = useT();
    const path = useInstitutionPath();
    const [thread, setThread] = useState<Thread | null>(null);
    const [reply, setReply] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [sending, setSending] = useState(false);
    const list = useRef<HTMLUListElement>(null);
    const [allOpen, setAllOpen] = useState(false);

    useEffect(() => {
        api<Thread>(path(`announcements/${postId}/thread`))
            .then(setThread)
            .catch(() => notify.error(t('This post could not be opened.')));
    }, [postId, path, t]);

    const send = async () => {
        if (!thread || sending || reply.trim() === '') {
            return;
        }

        setSending(true);
        setError(null);

        try {
            setThread(
                await api<Thread>(
                    path(`announcements/${postId}/replies`),
                    'POST',
                    {
                        body: reply,
                    },
                ),
            );
            setReply('');
            notify.success(t('Reply posted.'));
        } catch (e) {
            const data = (
                e as {
                    data?: { errors?: { body?: string[] }; message?: string };
                }
            ).data;
            const message =
                data?.errors?.body?.[0] ??
                data?.message ??
                t('The reply could not be posted. Try again.');
            setError(message);
            notify.error(message);
        } finally {
            setSending(false);
        }
    };

    const remove = async (id: number) => {
        if (
            !(await ask({
                message: t('Delete this reply?'),
                confirmLabel: t('Delete'),
                destructive: true,
            }))
        ) {
            return;
        }

        try {
            setThread(await api<Thread>(path(`replies/${id}`), 'DELETE'));
            notify.success(t('Reply deleted.'));
        } catch {
            notify.error(t('The reply could not be deleted.'));
        }
    };

    const newestFirst = [...(thread?.replies ?? [])].reverse();

    if (thread === null) {
        return (
            <p className="py-4 text-sm text-muted-foreground">
                {t('Loading...')}
            </p>
        );
    }

    return (
        <div className="mt-2 space-y-3">
            {/* The reply box stays on top; replies follow, newest first. */}
            {thread.canReply && (
                <div className="grid gap-2">
                    <MarkdownEditor
                        id={`reply-body-${postId}`}
                        uploadBase={path('')}
                        value={reply}
                        onChange={setReply}
                        placeholder={t('Write a reply')}
                        invalid={!!error}
                        minRows={2}
                        onSubmitShortcut={send}
                    />
                    <InputError message={error ?? undefined} />
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            size="sm"
                            onClick={send}
                            disabled={sending || reply.trim() === ''}
                            title="Ctrl/⌘ + Enter"
                        >
                            <MessageSquare aria-hidden="true" />
                            {t('Reply')}
                        </Button>
                    </div>
                </div>
            )}
            {thread.replies.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    {t('No replies yet. Be the first to reply.')}
                </p>
            ) : (
                <>
                    {/* The newest few under the post; all of them in a scrolling dialog. */}
                    <ul
                        ref={list}
                        aria-label={t('Replies')}
                        className="space-y-2"
                    >
                        {newestFirst.slice(0, SHOWN_REPLIES).map((r) => (
                            <li key={r.id}>
                                <ReplyItem reply={r} onDelete={remove} />
                            </li>
                        ))}
                    </ul>
                    {newestFirst.length > SHOWN_REPLIES && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => setAllOpen(true)}
                        >
                            {t('See all :count replies', {
                                count: newestFirst.length,
                            })}
                        </Button>
                    )}
                    <Dialog open={allOpen} onOpenChange={setAllOpen}>
                        <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-2xl">
                            <DialogHeader className="border-b px-5 py-4">
                                <DialogTitle>
                                    {t(':count replies', {
                                        count: newestFirst.length,
                                    })}
                                </DialogTitle>
                                <DialogDescription className="sr-only">
                                    {t('All replies, newest first')}
                                </DialogDescription>
                            </DialogHeader>
                            <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4">
                                {newestFirst.map((r) => (
                                    <li key={r.id}>
                                        <ReplyItem
                                            reply={r}
                                            onDelete={remove}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </DialogContent>
                    </Dialog>
                </>
            )}
        </div>
    );
}

const SHOWN_REPLIES = 3;

/** One reply: name on the left, time on the right, then the text. */
function ReplyItem({
    reply,
    onDelete,
}: {
    reply: Reply;
    onDelete: (id: number) => void;
}) {
    const t = useT();
    const initials = useInitials();

    return (
        <div
            className={cn(
                'rounded-lg bg-surface p-3',
                reply.mine && 'bg-primary-soft/40',
            )}
        >
            <div className="flex items-center gap-2">
                <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-xs font-semibold"
                >
                    {initials(reply.author)}
                </span>
                <span className="min-w-0 truncate text-sm font-semibold">
                    {reply.author}
                </span>
                <time
                    dateTime={reply.at}
                    className="ml-auto shrink-0 text-xs text-muted-foreground"
                >
                    {formatRelative(reply.at)}
                </time>
                {reply.canDelete && (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        className="-my-1 shrink-0 hover:bg-destructive-soft"
                        aria-label={t('Delete reply')}
                        onClick={() => onDelete(reply.id)}
                    >
                        <Trash2
                            aria-hidden="true"
                            className="text-destructive"
                        />
                    </Button>
                )}
            </div>
            <div
                className="markdown mt-1.5 pl-9 text-sm"
                dangerouslySetInnerHTML={{ __html: reply.html }}
            />
        </div>
    );
}

function PostMeta({
    author,
    at,
    unread = false,
    pinned = false,
}: {
    author: string;
    at: string;
    unread?: boolean;
    pinned?: boolean;
}) {
    const t = useT();
    const initials = useInitials();

    return (
        <div className="flex min-w-0 items-center gap-2">
            <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold"
            >
                {initials(author)}
            </span>
            <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                    <span className="truncate font-semibold">{author}</span>
                    {pinned && (
                        <Badge size="sm">
                            <Pin aria-hidden="true" />
                            {t('Pinned')}
                        </Badge>
                    )}
                    {unread && (
                        <Badge size="sm" variant="solid">
                            {t('New')}
                        </Badge>
                    )}
                </p>
                <time dateTime={at} className="text-xs text-muted-foreground">
                    {formatRelative(at)}
                </time>
            </div>
        </div>
    );
}
