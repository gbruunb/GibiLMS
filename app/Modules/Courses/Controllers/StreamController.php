<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Actions\PostAnnouncement;
use App\Modules\Courses\Actions\PostComment;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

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

        $post->handle($section, $request->user(), $data['body'], $roles->isStaff($request->user(), $section->id), $data['kind'] === 'announcement', (bool) ($data['pinned'] ?? false));

        return back();
    }

    public function pin(Request $request, Announcement $announcement): RedirectResponse
    {
        $this->authorize('pin', $announcement);
        $announcement->update(['pinned_at' => $request->boolean('pinned') ? now() : null]);

        return back();
    }

    public function destroy(Announcement $announcement): RedirectResponse
    {
        $this->authorize('delete', $announcement);
        $announcement->delete();

        return back();
    }

    public function comment(Request $request, AssignmentSection $assignmentSection, PostComment $post): RedirectResponse
    {
        $this->authorize('view', $assignmentSection);
        $data = $request->validate(['body' => ['required', 'string', 'max:5000']]);
        $post->handle($assignmentSection, $request->user(), 'public', $data['body']);

        return back();
    }
}
