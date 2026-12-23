<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Actions\CreateSection;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Support\NotificationPreferences;
use App\Modules\Submissions\Models\Submission;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class SectionController extends Controller
{
    public function store(Request $request, Course $course, CreateSection $create): RedirectResponse
    {
        $this->authorize('createSection', $course);
        $data = $request->validate(['name' => ['required', 'string', 'max:100']]);

        $section = $create->handle($course, $data['name'], $request->user());

        return redirect()->route('sections.members', ['section' => $section->id]);
    }

    /**
     * Course page for one section: pinned announcements and current work first (spec screen table).
     */
    public function show(Request $request, Section $section, SectionRoles $roles): Response
    {
        $this->authorize('view', $section);
        $user = $request->user();
        $staff = $roles->isStaff($user, $section->id) || $roles->managesCourse($user, $section->course);

        $items = AssignmentSection::query()
            ->with('assignment.module')
            ->where('section_id', $section->id)
            ->when(! $staff, fn ($q) => $q->where('status', PublishStatus::Published->value))
            ->orderByRaw('due_at is null, due_at')
            ->get();

        $mine = $staff ? collect() : Submission::query()
            ->with('currentVersion', 'assignmentSection')
            ->where('user_id', $user->id)
            ->whereIn('assignment_section_id', $items->pluck('id'))
            ->get()
            ->keyBy('assignment_section_id');

        return Inertia::render('sections/show', [
            'section' => [
                'id' => $section->id,
                'name' => $section->name,
                'course' => ['id' => $section->course->id, 'code' => $section->course->code, 'title' => $section->course->title],
                'archived' => $section->archived_at !== null,
            ],
            'announcements' => Inertia::defer(fn () => $section->announcements()
                ->with('author')
                ->orderByRaw('pinned_at is null, pinned_at desc')
                ->latest()
                ->limit(20)
                ->get()
                ->map(fn (Announcement $a) => [
                    'id' => $a->id,
                    'kind' => $a->kind,
                    'body' => $a->body,
                    'pinned' => $a->pinned_at !== null,
                    'author' => $a->author?->name,
                    'at' => $a->created_at->toIso8601String(),
                ])->values()),
            'work' => $items->map(function (AssignmentSection $as) use ($mine) {
                /** @var Submission|null $submission */
                $submission = $mine->get($as->id);

                return [
                    'id' => $as->id,
                    'title' => $as->assignment->title,
                    'type' => $as->assignment->type->value,
                    'module' => $as->assignment->module?->title,
                    'status' => $as->status->value,
                    'dueAt' => $as->due_at?->toIso8601String(),
                    'state' => $submission?->state->value ?? 'not_submitted',
                    'late' => $submission?->isLate() ?? false,
                    'missing' => $submission ? $submission->isMissing() : ($as->due_at?->isPast() ?? false),
                ];
            })->values(),
            'muted' => app(NotificationPreferences::class)->isMuted($user, $section->id),
            'can' => [
                'staff' => $staff,
                'manageMembers' => $user->can('manageMembers', $section),
                'post' => $staff,
            ],
        ]);
    }

    /** NTF-3: mute email and push for one course, from the course page. */
    public function mute(Request $request, Section $section, NotificationPreferences $prefs): RedirectResponse
    {
        $this->authorize('view', $section);
        $mode = $request->boolean('muted') ? NotificationMode::Off : NotificationMode::Instant;

        foreach ([NotificationChannel::Email, NotificationChannel::Push] as $channel) {
            $prefs->set($request->user(), $section->institution_id, $section->id, $channel, $mode);
        }

        return back();
    }
}
