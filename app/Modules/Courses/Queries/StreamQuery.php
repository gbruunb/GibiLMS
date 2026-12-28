<?php

namespace App\Modules\Courses\Queries;

use App\Models\User;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Models\StreamRead;
use App\Modules\Courses\Support\SectionRoles;
use App\Support\Markdown;
use Illuminate\Support\Collection;

/**
 * The section stream for one person: posts with their replies count, and
 * what is new to them (unseen posts, replies since they last opened a thread).
 */
final class StreamQuery
{
    /** Posts per tab, and how many more each "Show older posts" adds. */
    public const PAGE = 30;

    private const MAX = 600;

    private const KINDS = ['announcement', 'discussion'];

    public function __construct(private SectionRoles $roles) {}

    /**
     * @return array{items: list<array<string, mixed>>, unread: array{announcement: int, discussion: int}, limit: int, more: array{announcement: bool, discussion: bool}}
     */
    public function forSection(Section $section, User $user, int $limit = self::PAGE): array
    {
        $limit = self::clamp($limit);
        // Each kind has its own page, so a busy discussion never pushes an
        // announcement out of its tab. One extra row tells if there are more.
        $pages = collect(self::KINDS)->mapWithKeys(fn (string $kind) => [$kind => $section->announcements()
            ->where('kind', $kind)
            ->with('author')
            ->withCount('replies')
            ->orderByRaw('pinned_at is null, pinned_at desc')
            ->latest()->latest('id')
            ->limit($limit + 1)
            ->get()]);
        /** @var Collection<int, Announcement> $posts */
        $posts = $pages->flatMap(fn ($page) => $page->take($limit))->values();
        $more = fn (string $kind) => $pages[$kind]->count() > $limit && $limit < self::MAX;

        $reads = $this->reads($user, $posts->pluck('id'));
        $otherReplies = $this->repliesByOthers($user, $posts);
        $staff = $this->roles->isStaff($user, $section->id);

        $items = $posts->map(function (Announcement $a) use ($user, $reads, $otherReplies, $staff) {
            $read = $reads->get($a->id);
            $newReplies = $otherReplies->get($a->id, collect())
                ->filter(fn ($at) => $read?->replies_read_at === null || $at > $read->replies_read_at)
                ->count();

            return [
                ...$this->post($a, $user, $staff),
                'replyCount' => (int) $a->getAttribute('replies_count'),
                'unread' => $a->author_id !== $user->id && $read?->seen_at === null,
                'newReplies' => $newReplies,
            ];
        })->values();

        $unread = fn (string $kind) => $items->where('kind', $kind)
            ->filter(fn ($i) => $i['unread'] || $i['newReplies'] > 0)
            ->count();

        return [
            'items' => array_values($items->all()),
            'unread' => ['announcement' => $unread('announcement'), 'discussion' => $unread('discussion')],
            'limit' => $limit,
            'more' => ['announcement' => $more('announcement'), 'discussion' => $more('discussion')],
        ];
    }

    /**
     * One post and all its replies, for the thread dialog.
     *
     * @return array<string, mixed>
     */
    public function thread(Announcement $announcement, User $user): array
    {
        $staff = $this->roles->isStaff($user, $announcement->section_id);
        $member = $staff || $this->roles->role($user, $announcement->section_id) !== null;

        return [
            'post' => $this->post($announcement->loadMissing('author'), $user, $staff),
            'replies' => $announcement->replies()->with('author')->oldest()->get()
                ->map(fn (Comment $c) => [
                    'id' => $c->id,
                    'html' => Markdown::toHtml($c->body),
                    'author' => $c->author->name ?? __('Deleted user'),
                    'at' => $c->created_at->toIso8601String(),
                    'mine' => $c->author_id === $user->id,
                    'canDelete' => $c->author_id === $user->id || $staff,
                ])->values()->all(),
            'canReply' => $member && $announcement->kind === 'discussion',
        ];
    }

    /** Marks the post seen and its replies read, now. */
    public function markThreadRead(Announcement $announcement, User $user): void
    {
        $read = StreamRead::query()->firstOrNew(['announcement_id' => $announcement->id, 'user_id' => $user->id]);
        $read->seen_at ??= now();
        $read->replies_read_at = now();
        $read->save();
    }

    private static function clamp(int $limit): int
    {
        return max(self::PAGE, min(self::MAX, $limit));
    }

    /** Marks the newest posts of one tab seen (the list was on screen). */
    public function markKindSeen(Section $section, User $user, string $kind, int $limit = self::PAGE): void
    {
        $ids = $section->announcements()->where('kind', $kind)
            ->orderByRaw('pinned_at is null, pinned_at desc')->latest()->latest('id')
            ->limit(self::clamp($limit))->pluck('id');
        $seen = StreamRead::query()->where('user_id', $user->id)->whereIn('announcement_id', $ids)->whereNotNull('seen_at')->pluck('announcement_id');

        foreach ($ids->diff($seen) as $id) {
            StreamRead::query()->updateOrCreate(
                ['announcement_id' => $id, 'user_id' => $user->id],
                ['seen_at' => now()],
            );
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function post(Announcement $a, User $user, bool $staff): array
    {
        return [
            'id' => $a->id,
            'kind' => $a->kind,
            'html' => Markdown::toHtml($a->body),
            'pinned' => $a->pinned_at !== null,
            'author' => $a->author->name ?? __('Deleted user'),
            'at' => $a->created_at->toIso8601String(),
            'mine' => $a->author_id === $user->id,
            'canDelete' => $a->author_id === $user->id || $staff,
        ];
    }

    /**
     * @param  Collection<int, int>  $ids
     * @return Collection<int, StreamRead>
     */
    private function reads(User $user, Collection $ids): Collection
    {
        return StreamRead::query()->where('user_id', $user->id)->whereIn('announcement_id', $ids)->get()->keyBy('announcement_id');
    }

    /**
     * Times of replies written by other people, per post.
     *
     * @param  Collection<int, Announcement>  $posts
     * @return Collection<array-key, mixed>
     */
    private function repliesByOthers(User $user, Collection $posts): Collection
    {
        if ($posts->isEmpty()) {
            return collect();
        }

        return Comment::query()
            ->where('commentable_type', $posts->first()->getMorphClass())
            ->whereIn('commentable_id', $posts->pluck('id'))
            ->where(fn ($q) => $q->whereNull('author_id')->orWhere('author_id', '!=', $user->id))
            ->get(['commentable_id', 'created_at'])
            ->groupBy('commentable_id')
            ->map(fn ($rows) => $rows->pluck('created_at'));
    }
}
