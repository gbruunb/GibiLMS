<?php

namespace App\Modules\Grading\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Grading\Actions\SaveRubric;
use App\Modules\Grading\Models\Grade;
use App\Modules\Grading\Models\GradeCategory;
use App\Modules\Grading\Models\GradeScale;
use App\Modules\Grading\Queries\GradebookQuery;
use App\Modules\Grading\Support\GradebookCalculator;
use App\Support\Inertia\Deferred;
use BcMath\Number;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class GradebookController extends Controller
{
    public function show(Request $request, Course $course, GradebookQuery $query): Response
    {
        $this->authorize('grade', $course);
        $sectionId = $request->integer('section') ?: null;

        return Inertia::render('grading/gradebook', [
            'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title, 'countMissingAsZero' => $course->countsMissingAsZero()],
            'sections' => $course->sections()->orderBy('name')->get(['id', 'name']),
            'sectionId' => $sectionId,
            'gradebook' => Deferred::prop(fn () => $query->forCourse($course, $sectionId)),
            'categories' => $course->gradeCategories()->get()->map(fn (GradeCategory $c) => ['id' => $c->id, 'name' => $c->name, 'weight' => $c->weight, 'dropLowest' => $c->drop_lowest])->values(),
            'scale' => $course->gradeScales()->get()->map(fn (GradeScale $s) => ['letter' => $s->letter, 'minPercent' => $s->min_percent])->values(),
            'can' => ['manage' => $request->user()->can('manage', $course)],
        ]);
    }

    /** GRD-6: CSV for the registrar, with a BOM so Excel reads Thai correctly. */
    public function export(Request $request, Course $course, GradebookQuery $query): StreamedResponse
    {
        $this->authorize('grade', $course);
        $data = $query->forCourse($course, $request->integer('section') ?: null);

        return response()->streamDownload(function () use ($data) {
            $out = fopen('php://output', 'w');

            if ($out === false) {
                return;
            }
            fwrite($out, "\u{FEFF}");
            fputcsv($out, array_map(self::cell(...), ['student_code', 'name', 'email', 'section', ...array_map(fn ($a) => $a['title'].' ('.($a['maxPoints'] ?? '-').')', $data['assignments']), 'percent', 'letter']), escape: '');

            foreach ($data['students'] as $s) {
                fputcsv($out, array_map(self::cell(...), [
                    $s['studentCode'], $s['name'], $s['email'], $s['section'],
                    ...array_map(fn ($a) => $s['items'][$a['id']] === null ? '' : ($s['items'][$a['id']]['state'] === 'excused' ? 'EX' : ($s['items'][$a['id']]['released'] ?? '')), $data['assignments']),
                    $s['percent'], $s['letter'],
                ]), escape: '');
            }

            fclose($out);
        }, 'gradebook-'.preg_replace('#[/\\\\\x00-\x1f]+#', '-', $course->code).'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /**
     * Names and titles are typed by people. A spreadsheet runs text that starts
     * like a formula, so it gets a quote mark in front; numbers stay numbers.
     */
    private static function cell(mixed $value): string
    {
        $text = (string) $value;

        return ! is_numeric($text) && preg_match('/^\s*[=+\-@\t\r]/', $text) === 1 ? "'{$text}" : $text;
    }

    public function categories(Request $request, Course $course): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $request->validate([
            'categories' => ['array'],
            'categories.*.id' => ['nullable', 'integer'],
            'categories.*.name' => ['required', 'string', 'max:100'],
            'categories.*.weight' => ['required', 'numeric', 'min:0', 'max:100'],
            'categories.*.drop_lowest' => ['required', 'integer', 'min:0', 'max:20'],
        ]);
        $categories = $data['categories'] ?? [];

        $sum = array_reduce($categories, fn (Number $s, $c) => $s + new Number(GradebookCalculator::numeric((string) $c['weight']) ?? '0'), new Number('0'));
        if ($categories !== [] && $sum != new Number('100')) {
            throw ValidationException::withMessages(['categories' => __('Category weights must add up to 100 (now :sum).', ['sum' => $sum->value])]);
        }

        DB::transaction(function () use ($course, $categories) {
            $keep = [];
            foreach (array_values($categories) as $position => $c) {
                $category = isset($c['id']) ? $course->gradeCategories()->whereKey((int) $c['id'])->first() : null;
                $category ??= new GradeCategory(['course_id' => $course->id]);
                $category->fill(['name' => $c['name'], 'weight' => $c['weight'], 'drop_lowest' => $c['drop_lowest'], 'position' => $position])->save();
                $keep[] = $category->id;
            }

            $removed = $course->gradeCategories()->whereNotIn('id', $keep)->pluck('id');
            Assignment::query()->whereIn('category_id', $removed)->update(['category_id' => null]);
            GradeCategory::query()->whereIn('id', $removed)->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Grade categories saved.')]);

        return back();
    }

    public function scale(Request $request, Course $course): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $request->validate([
            'scale' => ['array'],
            'scale.*.letter' => ['required', 'string', 'max:5', 'distinct'],
            'scale.*.min_percent' => ['required', 'numeric', 'min:0', 'max:100'],
        ]);

        DB::transaction(function () use ($course, $data) {
            $course->gradeScales()->delete();
            foreach ($data['scale'] ?? [] as $step) {
                GradeScale::query()->create(['course_id' => $course->id, 'letter' => $step['letter'], 'min_percent' => $step['min_percent']]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Grade scale saved.')]);

        return back();
    }

    public function rubric(Request $request, Assignment $assignment, SaveRubric $save): RedirectResponse
    {
        $this->authorize('manage', $assignment);
        $data = $request->validate([
            'criteria' => ['array'],
            'criteria.*.id' => ['nullable', 'integer'],
            'criteria.*.title' => ['required', 'string', 'max:255'],
            'criteria.*.description' => ['nullable', 'string', 'max:2000'],
            'criteria.*.points' => ['required', 'numeric', 'min:0', 'max:99999'],
        ]);
        $save->handle($assignment, $data['criteria'] ?? []);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Rubric saved.')]);

        return back();
    }

    /** "คะแนนของฉัน": released grades and how the total is worked out (spec screen table). */
    public function mine(Request $request, Section $section, GradebookQuery $query, SectionRoles $roles): Response
    {
        $this->authorize('view', $section);
        $course = $section->course;
        $data = $query->forStudent($course, $section->id, $request->user()->id);

        return Inertia::render('grading/my-grades', [
            'section' => ['id' => $section->id, 'name' => $section->name, 'course' => ['id' => $course->id, 'code' => $course->code, 'title' => $course->title]],
            'assignments' => $data['assignments'],
            'row' => $data['row'],
            'categories' => $data['categories'],
            'scale' => $data['scale'],
            'countMissingAsZero' => $course->countsMissingAsZero(),
            // The rubric breakdown as released, per assignment (snapshot, not drafts).
            'rubrics' => Grade::query()
                ->whereNotNull('released_at')
                ->whereNotNull('released_rubric')
                ->whereHas('submission', fn ($q) => $q->where('user_id', $request->user()->id)
                    ->whereHas('assignmentSection', fn ($q) => $q->where('section_id', $section->id)))
                ->with('submission.assignmentSection')
                ->get()
                ->mapWithKeys(fn (Grade $g) => [$g->submission->assignmentSection->assignment_id => $g->released_rubric]),
        ]);
    }
}
