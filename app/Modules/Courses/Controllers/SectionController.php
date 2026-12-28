<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Actions\CreateSection;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Queries\StreamQuery;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Support\NotificationPreferences;
use App\Modules\Submissions\Models\Submission;
use App\Support\Inertia\Deferred;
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

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Section added.')]);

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
            'stream' => Deferred::prop(fn () => app(StreamQuery::class)->forSection($section, $user, $request->integer('posts'))),
            'work' => $items->map(function (AssignmentSection $as) use ($mine) {
                /** @var Submission|null $submission */
                $submission = $mine->get($as->id);

                return [
                    'id' => $as->id,
                    'title' => $as->assignment->title,
                    'type' => $as->assignment->type->value,
                    'module' => $as->assignment->module?->title,
                    'moduleId' => $as->assignment->module_id,
                    'status' => $as->status->value,
                    'dueAt' => $as->due_at?->toIso8601String(),
                    'state' => $submission?->state->value ?? 'not_submitted',
                    'late' => $submission?->isLate() ?? false,
                    'missing' => $submission ? $submission->isMissing() : ($as->due_at?->isPast() ?? false),
                ];
            })->values(),
            // Units in the course's order, so work and materials group the same way.
            'modules' => $section->course->modules()->get()->map(fn (CourseModule $m) => ['id' => $m->id, 'title' => $m->title])->values(),
            'materials' => Material::query()->withCount('attachments')
                ->where('course_id', $section->course_id)
                // Staff see every material of the course; students the published ones for this section.
                ->when(! $staff, fn ($q) => $q->visibleToSections([$section->id]))
                ->orderBy('position')->orderBy('id')->get()
                ->map(fn (Material $m) => [
                    'id' => $m->id,
                    'title' => $m->title,
                    'moduleId' => $m->module_id,
                    'published' => $m->isPublished(),
                    'attachments' => $m->attachments_count,
                    'updatedAt' => $m->updated_at->toIso8601String(),
                ])->values(),
            'muted' => app(NotificationPreferences::class)->isMuted($user, $section->id),
            'can' => [
                'staff' => $staff,
                'manageMembers' => $user->can('manageMembers', $section),
                'post' => $staff,
            ],
        ]);
    }

    /** NTF-3: mute a course: no bell, email or push from it. Its work still shows in My work. */
    public function mute(Request $request, Section $section, NotificationPreferences $prefs): RedirectResponse
    {
        $this->authorize('view', $section);

        if ($request->boolean('muted')) {
            foreach (NotificationChannel::cases() as $channel) {
                $prefs->set($request->user(), $section->institution_id, $section->id, $channel, NotificationMode::Off);
            }
        } else {
            // Back to the person's own settings, which may be a digest or off.
            $prefs->clearSection($request->user(), $section->id);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => $request->boolean('muted') ? __('This course is muted.') : __('Notifications for this course are on again.')]);

        return back();
    }
}
