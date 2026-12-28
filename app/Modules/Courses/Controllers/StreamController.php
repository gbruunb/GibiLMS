<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Actions\AttachPostFiles;
use App\Modules\Courses\Actions\PostAnnouncement;
use App\Modules\Courses\Actions\PostComment;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Queries\StreamQuery;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Announcements, discussion and class comments on assignments (ANN-1, COM-1).
 */
final class StreamController extends Controller
{
    public function store(Request $request, Section $section, PostAnnouncement $post, SectionRoles $roles): RedirectResponse
    {
        $this->authorize('view', $section);
        $data = $request->validate([
            'body' => ['required', 'string', 'max:10000'],
            'kind' => ['required', 'in:announcement,discussion'],
            'pinned' => ['boolean'],
        ]);

        $posted = $post->handle($section, $request->user(), $data['body'], $roles->isStaff($request->user(), $section->id), $data['kind'] === 'announcement', (bool) ($data['pinned'] ?? false));

        // Say where it went: the page switches to that tab (UAT feedback).
        Inertia::flash('toast', ['type' => 'success', 'message' => $posted->kind === 'announcement'
            ? __('Announcement posted.')
            : __('Posted in Discussion.')]);

        return back();
    }

    public function pin(Request $request, Announcement $announcement): RedirectResponse
    {
        $this->authorize('pin', $announcement);
        $announcement->update(['pinned_at' => $request->boolean('pinned') ? now() : null]);
        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('pinned') ? __('Pinned to the top.') : __('Unpinned.')]);

        return back();
    }

    public function destroy(Announcement $announcement): RedirectResponse
    {
        $this->authorize('delete', $announcement);
        $announcement->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Post deleted.')]);

        return back();
    }

    /** A post and its replies, for the thread dialog; opening it reads the replies. */
    public function thread(Request $request, Announcement $announcement, StreamQuery $stream): JsonResponse
    {
        $this->authorize('view', $announcement);
        $stream->markThreadRead($announcement, $request->user());

        return response()->json($stream->thread($announcement, $request->user()));
    }

    public function reply(Request $request, Announcement $announcement, PostComment $post, StreamQuery $stream, AttachPostFiles $attach): JsonResponse
    {
        $this->authorize('reply', $announcement);
        $data = $request->validate(['body' => ['required', 'string', 'max:5000']]);

        $reply = $post->handle($announcement, $request->user(), 'public', trim($data['body']));
        $attach->handle($reply, $request->user(), $reply->body);
        $stream->markThreadRead($announcement, $request->user());

        return response()->json($stream->thread($announcement, $request->user()), 201);
    }

    public function destroyReply(Request $request, Comment $comment, StreamQuery $stream): JsonResponse
    {
        $announcement = $comment->commentable;
        abort_unless($announcement instanceof Announcement, 404);
        $this->authorize('view', $announcement);
        abort_unless($comment->author_id === $request->user()->id || $this->roles()->isStaff($request->user(), $announcement->section_id), 403);

        $comment->delete();

        return response()->json($stream->thread($announcement, $request->user()));
    }

    /** The list of one tab was on screen: its posts count as seen. */
    public function markRead(Request $request, Section $section, StreamQuery $stream): JsonResponse
    {
        $this->authorize('view', $section);
        $data = $request->validate(['kind' => ['required', 'in:announcement,discussion'], 'posts' => ['nullable', 'integer']]);
        $limit = (int) ($data['posts'] ?? StreamQuery::PAGE);
        $stream->markKindSeen($section, $request->user(), $data['kind'], $limit);

        return response()->json($stream->forSection($section, $request->user(), $limit)['unread']);
    }

    /** A class comment on an assignment: its author, or the section's staff. */
    public function destroyComment(Request $request, Comment $comment): RedirectResponse
    {
        $as = $comment->commentable;
        abort_unless($as instanceof AssignmentSection && $comment->visibility === 'public', 404);
        $this->authorize('view', $as);
        abort_unless($comment->author_id === $request->user()->id || $this->roles()->isStaff($request->user(), $as->section_id), 403);

        $comment->delete();
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Comment deleted.')]);

        return back();
    }

    private function roles(): SectionRoles
    {
        return app(SectionRoles::class);
    }

    public function comment(Request $request, AssignmentSection $assignmentSection, PostComment $post): RedirectResponse
    {
        $this->authorize('view', $assignmentSection);
        $data = $request->validate(['body' => ['required', 'string', 'max:5000']]);
        $post->handle($assignmentSection, $request->user(), 'public', $data['body']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Comment posted.')]);

        return back();
    }
}
