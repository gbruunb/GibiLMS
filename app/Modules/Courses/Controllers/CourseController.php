<?php

namespace App\Modules\Courses\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Actions\CreateCourse;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use App\Support\Inertia\Deferred;
use App\Support\Tenancy\Tenancy;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

        // One card per course, not per section: a teacher of Sec 1 and Sec 2
        // sees CS101 once, with both sections listed on it.
        $rank = ['instructor' => 0, 'ta' => 1, 'student' => 2];

        $courses = $enrollments
            ->groupBy(fn (Enrollment $e) => $e->section->course_id)
            ->map(function ($group) use ($rank) {
                $group = $group->sortBy(fn (Enrollment $e) => [$rank[$e->role->value], $e->section->name])->values();
                $first = $group->first();
                $course = $first->section->course;

                return [
                    'id' => $course->id,
                    'code' => $course->code,
                    'title' => $course->title,
                    // The strongest role decides where the card goes.
                    'role' => $first->role->value,
                    'section_id' => $first->section->id,
                    'archived' => $group->every(fn (Enrollment $e) => $e->section->archived_at !== null),
                    'sections' => $group->map(fn (Enrollment $e) => $e->section->name)->unique()->sort()->values(),
                ];
            })
            ->sortBy([['archived', 'asc'], ['code', 'asc']])
            ->values();

        // Someone in several institutions sees the others' courses exist too
        // (UAT: a TA looked for CS101 while Courses showed another institution).
        $current = Tenancy::current()->get();
        $elsewhere = DB::table('enrollments')
            ->join('sections', 'sections.id', '=', 'enrollments.section_id')
            ->join('institutions', 'institutions.id', '=', 'enrollments.institution_id')
            ->where('enrollments.user_id', $user->id)
            ->where('enrollments.status', 'active')
            ->when($current, fn ($q) => $q->where('enrollments.institution_id', '!=', $current->id))
            ->groupBy('institutions.id', 'institutions.slug', 'institutions.name')
            ->orderBy('institutions.name')
            ->selectRaw('institutions.slug, institutions.name, count(distinct sections.course_id) as courses')
            ->get()
            ->map(fn (\stdClass $r) => ['slug' => (string) $r->slug, 'name' => (string) $r->name, 'courses' => (int) $r->courses])
            ->values();

        return Inertia::render('courses/index', [
            'courses' => Deferred::prop(fn () => $courses),
            'elsewhere' => $elsewhere,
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

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Course created.')]);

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
                // A TA who is a student in another section sees that roster button hidden.
                'canViewRoster' => $user->can('viewRoster', $s),
            ])->values();

        // Only what this person can open: every section for those who manage the
        // course, their own sections for a TA, published work there for students.
        $isAdmin = $roles->isInstitutionAdmin($user);
        $shows = fn (AssignmentSection $as) => $manages
            || $roles->isStaff($user, $as->section_id)
            || ($as->status === PublishStatus::Published && ($isAdmin || $roles->role($user, $as->section_id) !== null));

        $assignments = $course->assignments()->with('assignmentSections.section')->orderBy('position')->orderBy('id')->get();

        return Inertia::render('courses/show', [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title, 'countMissingAsZero' => $course->countsMissingAsZero()],
            'sections' => $sections,
            'modules' => $course->modules()->get()->map(fn (CourseModule $m) => ['id' => $m->id, 'title' => $m->title])->values(),
            'assignments' => $assignments
                ->filter(fn (Assignment $a) => $manages || $a->assignmentSections->contains($shows))
                ->map(fn (Assignment $a) => [
                    'id' => $a->id,
                    'title' => $a->title,
                    'type' => $a->type->value,
                    'moduleId' => $a->module_id,
                    'maxPoints' => $a->max_points,
                    'publications' => $a->assignmentSections->filter($shows)->map(fn (AssignmentSection $as) => [
                        'id' => $as->id,
                        'section' => $as->section->name,
                        'status' => $as->status->value,
                        'dueAt' => $as->due_at?->toIso8601String(),
                    ])->values(),
                ])->values(),
            // Students see published materials meant for their sections; drafts are for the staff.
            'materials' => Material::query()->withCount('attachments')
                ->where('course_id', $course->id)
                ->when(! $manages, fn ($q) => $q->visibleToSections(array_values(array_map('intval', $sections->pluck('id')->all()))))
                ->orderBy('position')->orderBy('id')->get()
                ->map(fn (Material $m) => [
                    'id' => $m->id,
                    'title' => $m->title,
                    'moduleId' => $m->module_id,
                    'published' => $m->isPublished(),
                    'attachments' => $m->attachments_count,
                    'sections' => $m->section_ids === null ? null : count($m->section_ids),
                ])->values(),
            'archived' => $course->sections()->exists() && ! $course->sections()->whereNull('archived_at')->exists(),
            'deletable' => $user->can('archive', $course) && $this->isEmpty($course),
            'can' => [
                'archive' => $user->can('archive', $course),
                'manage' => $manages,
                'grade' => $roles->isCourseStaff($user, $course),
                'createSection' => $user->can('createSection', $course),
            ],
        ]);
    }

    /** Every section goes to the archive: off the course list, My work and joining. */
    public function archive(Course $course): RedirectResponse
    {
        $this->authorize('archive', $course);
        $course->sections()->whereNull('archived_at')->update(['archived_at' => now()]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Course archived.')]);

        return back();
    }

    public function unarchive(Course $course): RedirectResponse
    {
        $this->authorize('archive', $course);
        $course->sections()->update(['archived_at' => null]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Course restored.')]);

        return back();
    }

    /**
     * Only an empty course: no work, materials, posts or students. Anything
     * with students' work is archived instead, so nothing of theirs is lost.
     */
    public function destroy(Course $course): RedirectResponse
    {
        $this->authorize('archive', $course);

        if (! $this->isEmpty($course)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Only an empty course can be deleted. Archive it instead.')]);

            return back();
        }

        DB::transaction(function () use ($course) {
            $sectionIds = $course->sections()->pluck('id');
            // Children first: tenant foreign keys do not cascade.
            foreach (['notification_preferences', 'invitations', 'enrollments'] as $table) {
                DB::table($table)->whereIn('section_id', $sectionIds)->delete();
            }
            foreach (['modules', 'grade_categories', 'grade_scales'] as $table) {
                DB::table($table)->where('course_id', $course->id)->delete();
            }
            $course->sections()->delete();
            $course->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Course deleted.')]);

        return redirect()->route('courses.index');
    }

    private function isEmpty(Course $course): bool
    {
        $sectionIds = $course->sections()->pluck('id');

        return ! $course->assignments()->exists()
            && ! Material::query()->where('course_id', $course->id)->exists()
            && ! DB::table('announcements')->whereIn('section_id', $sectionIds)->exists()
            && ! Enrollment::query()->whereIn('section_id', $sectionIds)->where('role', 'student')->exists();
    }

    public function updateSettings(Request $request, Course $course): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $request->validate(['count_missing_as_zero' => ['required', 'boolean']]);

        $course->update(['settings' => [...$course->settings, 'count_missing_as_zero' => $data['count_missing_as_zero']]]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Grading rules saved.')]);

        return back();
    }
}
