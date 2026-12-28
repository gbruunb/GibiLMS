<?php

namespace App\Modules\Assignments\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Actions\PublishToSections;
use App\Modules\Assignments\Actions\RevertToDraft;
use App\Modules\Assignments\Actions\SaveAssignment;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Grading\Models\GradeCategory;
use App\Modules\Integrations\Models\Attachment;
use App\Modules\Integrations\Models\File;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Assignment editor: content plus the sections it is published to (spec screen table).
 */
final class AssignmentController extends Controller
{
    public function create(Course $course): Response
    {
        $this->authorize('manage', $course);

        return Inertia::render('assignments/edit', $this->editorProps($course, null));
    }

    public function store(Request $request, Course $course, SaveAssignment $save, PublishToSections $publish): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $this->validated($request, $course);

        $assignment = DB::transaction(function () use ($course, $data, $request, $save, $publish) {
            $assignment = $save->handle($course, $data, $request->user());
            $this->syncMaterials($assignment, $data['material_file_ids'] ?? []);
            $publish->handle($assignment, $data['targets'] ?? []);

            return $assignment;
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Assignment saved.')]);

        return redirect()->route('courses.show', ['course' => $course->id, 'assignment' => $assignment->id]);
    }

    public function edit(Assignment $assignment): Response
    {
        $this->authorize('manage', $assignment);

        return Inertia::render('assignments/edit', $this->editorProps($assignment->course, $assignment));
    }

    public function update(Request $request, Assignment $assignment, SaveAssignment $save, PublishToSections $publish): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        $data = $this->validated($request, $assignment->course);

        // The rubric decides the points; the form cannot set another total.
        $rubricTotal = $assignment->rubric?->criteria()->exists() ? $assignment->rubric->criteria()->sum('points') : null;

        if ($rubricTotal !== null) {
            $data['max_points'] = $rubricTotal;
        }

        DB::transaction(function () use ($assignment, $data, $request, $save, $publish) {
            $save->handle($assignment->course, $data, $request->user(), $assignment);
            $this->syncMaterials($assignment, $data['material_file_ids'] ?? []);
            $publish->handle($assignment, $data['targets'] ?? []);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Assignment saved.')]);

        return redirect()->route('courses.show', ['course' => $assignment->course_id]);
    }

    public function revert(AssignmentSection $assignmentSection, RevertToDraft $revert): RedirectResponse
    {
        $this->authorize('manage', $assignmentSection->assignment);
        $revert->handle($assignmentSection);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Moved back to draft.')]);

        return back();
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, Course $course): array
    {
        $sectionIds = $course->sections()->pluck('id')->all();

        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'instructions' => ['nullable', 'string', 'max:20000'],
            'max_points' => ['nullable', 'numeric', 'min:0', 'max:99999.99'],
            'module_id' => ['nullable', Rule::in($course->modules()->pluck('id')->all())],
            'category_id' => ['nullable', Rule::in($course->gradeCategories()->pluck('id')->all())],
            'targets' => ['array'],
            'targets.*.section_id' => ['required', Rule::in($sectionIds)],
            'targets.*.publish_at' => ['nullable', 'date'],
            'targets.*.due_at' => ['nullable', 'date'],
            'targets.*.closes_at' => ['nullable', 'date', 'after_or_equal:targets.*.due_at'],
            'targets.*.draft' => ['boolean'],
            'material_file_ids' => ['array'],
            'material_file_ids.*' => ['integer'],
        ]);
    }

    /**
     * @param  list<int>  $fileIds
     */
    private function syncMaterials(Assignment $assignment, array $fileIds): void
    {
        // Only the editor's own uploads, or files the assignment already had:
        // another person's upload cannot be attached by guessing its id.
        $kept = $assignment->attachments()->where('kind', 'file')->pluck('file_id')->all();
        $allowed = File::query()
            ->whereIn('id', $fileIds)
            ->where(fn ($q) => $q->where('uploader_id', auth()->id())->orWhereIn('id', $kept))
            ->pluck('id')
            ->all();

        $assignment->attachments()->delete();
        $position = 0;

        foreach ($fileIds as $fileId) {
            if (in_array((int) $fileId, $allowed, true)) {
                $assignment->attachments()->create(['kind' => 'file', 'file_id' => $fileId, 'position' => $position++]);
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function editorProps(Course $course, ?Assignment $assignment): array
    {
        $publications = $assignment?->assignmentSections()->get()->keyBy('section_id') ?? collect();

        return [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title],
            'assignment' => $assignment ? [
                'id' => $assignment->id,
                'title' => $assignment->title,
                'instructions' => $assignment->instructions,
                'maxPoints' => $assignment->max_points,
                'moduleId' => $assignment->module_id,
                'categoryId' => $assignment->category_id,
                'materials' => $assignment->attachments()->with('file')->where('kind', 'file')->get()->filter(fn (Attachment $a) => $a->file !== null)->map(fn (Attachment $a) => [
                    'id' => $a->file?->id, 'name' => $a->file?->original_name, 'size' => $a->file?->size,
                ])->values(),
            ] : null,
            'affected' => $assignment ? app(SaveAssignment::class)->affectedSections($assignment) : [],
            'rubric' => $assignment?->rubric?->criteria()->get()->map(fn ($c) => ['id' => $c->id, 'title' => $c->title, 'points' => $c->points])->values() ?? [],
            'sections' => $course->sections()->whereNull('archived_at')->orderBy('name')->get()->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'publication' => ($p = $publications->get($s->id)) ? [
                    'id' => $p->id,
                    'status' => $p->status->value,
                    'publishAt' => $p->publish_at?->toIso8601String(),
                    'dueAt' => $p->due_at?->toIso8601String(),
                    'closesAt' => $p->closes_at?->toIso8601String(),
                    // Back to draft is not offered once someone has submitted (CNT-4).
                    'hasSubmissions' => $p->hasStudentWork(),
                ] : null,
            ])->values(),
            'modules' => $course->modules()->get()->map(fn (CourseModule $m) => ['id' => $m->id, 'title' => $m->title])->values(),
            'categories' => $course->gradeCategories()->get()->map(fn (GradeCategory $c) => ['id' => $c->id, 'name' => $c->name])->values(),
        ];
    }
}
