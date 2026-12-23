<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Actions\CreateCourse;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

final class CourseController extends Controller
{
    public function index(Request $request, SectionRoles $roles): Response
    {
        $user = $request->user();

        $enrollments = Enrollment::query()
            ->with('section.course')
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->get();

        $sections = $enrollments->map(fn (Enrollment $e) => [
            'id' => $e->section->id,
            'name' => $e->section->name,
            'course' => ['id' => $e->section->course->id, 'code' => $e->section->course->code, 'title' => $e->section->course->title],
            'role' => $e->role->value,
            'archived' => $e->section->archived_at !== null,
        ])->sortBy([['archived', 'asc'], ['course.code', 'asc']])->values();

        return Inertia::render('courses/index', [
            'sections' => Inertia::defer(fn () => $sections),
            'canCreate' => $roles->canCreateCourses($user),
        ]);
    }

    public function store(Request $request, CreateCourse $create): RedirectResponse
    {
        $this->authorize('create', Course::class);

        $data = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'title' => ['required', 'string', 'max:255'],
            'section_name' => ['required', 'string', 'max:100'],
        ]);

        $course = $create->handle($request->user(), $data['code'], $data['title'], $data['section_name']);

        return redirect()->route('courses.show', ['course' => $course->id]);
    }

    public function show(Request $request, Course $course, SectionRoles $roles): Response
    {
        $this->authorize('view', $course);
        $user = $request->user();
        $manages = $roles->managesCourse($user, $course);

        $sections = $course->sections()->orderBy('name')->get()
            ->filter(fn (Section $s) => $manages || $roles->role($user, $s->id) !== null)
            ->map(fn (Section $s) => [
                'id' => $s->id,
                'name' => $s->name,
                'role' => $roles->role($user, $s->id)?->value,
                'archived' => $s->archived_at !== null,
                'students' => $s->enrollments()->where('status', 'active')->where('role', 'student')->count(),
            ])->values();

        $assignments = $course->assignments()->with('assignmentSections.section')->orderBy('position')->orderBy('id')->get();

        return Inertia::render('courses/show', [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title, 'countMissingAsZero' => $course->countsMissingAsZero()],
            'sections' => $sections,
            'modules' => $course->modules()->get()->map(fn (CourseModule $m) => ['id' => $m->id, 'title' => $m->title])->values(),
            'assignments' => $assignments
                ->filter(fn (Assignment $a) => $manages || $a->assignmentSections->contains(fn ($as) => $as->status === PublishStatus::Published))
                ->map(fn (Assignment $a) => [
                    'id' => $a->id,
                    'title' => $a->title,
                    'type' => $a->type->value,
                    'moduleId' => $a->module_id,
                    'maxPoints' => $a->max_points,
                    'publications' => $a->assignmentSections->map(fn ($as) => [
                        'id' => $as->id,
                        'section' => $as->section->name,
                        'status' => $as->status->value,
                        'dueAt' => $as->due_at?->toIso8601String(),
                    ])->values(),
                ])->values(),
            'can' => [
                'manage' => $manages,
                'grade' => $roles->isCourseStaff($user, $course),
                'createSection' => $user->can('createSection', $course),
            ],
        ]);
    }

    public function updateSettings(Request $request, Course $course): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $request->validate(['count_missing_as_zero' => ['required', 'boolean']]);

        $course->update(['settings' => [...$course->settings, 'count_missing_as_zero' => $data['count_missing_as_zero']]]);

        return back();
    }
}
