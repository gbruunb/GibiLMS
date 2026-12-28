<?php

namespace App\Modules\Grading\Queries;

use App\Modules\Courses\Models\Course;
use App\Modules\Grading\Support\GradebookCalculator;
use App\Support\Tenancy\TenantDB;
use Carbon\CarbonImmutable;
use Illuminate\Support\Arr;

/**
 * Students x assignments for one course (spec gradebook screen), Query Builder
 * through TenantDB per spec. Totals use released points only, i.e. what
 * students see.
 */
final class GradebookQuery
{
    public function __construct(private GradebookCalculator $calculator) {}

    /**
     * One student's own row. Draft scores stay on the server until they are
     * released (GRD-2), and work given only to other sections is left out.
     *
     * @return array{assignments: array<int, array<string, mixed>>, row: array<string, mixed>|null, categories: array<int, array<string, mixed>>, scale: array<int, array{letter: string, min_percent: string}>}
     */
    public function forStudent(Course $course, int $sectionId, int $userId): array
    {
        $data = $this->forCourse($course, $sectionId, $userId);
        $row = $data['students'][0] ?? null;

        if ($row !== null) {
            $row['items'] = array_filter(array_map(
                fn (?array $item) => $item === null ? null : Arr::except($item, 'draft'),
                $row['items'],
            ));
            $data['assignments'] = array_values(array_filter($data['assignments'], fn (array $a) => isset($row['items'][$a['id']])));
        }

        return ['assignments' => $data['assignments'], 'row' => $row, 'categories' => $data['categories'], 'scale' => $data['scale']];
    }

    /**
     * @return array{assignments: array<int, array<string, mixed>>, students: list<array<string, mixed>>, categories: array<int, array<string, mixed>>, scale: array<int, array{letter: string, min_percent: string}>}
     */
    public function forCourse(Course $course, ?int $sectionId = null, ?int $onlyUserId = null): array
    {
        $now = CarbonImmutable::now();

        $assignments = TenantDB::table('assignments', 'a')
            ->where('a.course_id', $course->id)
            ->whereExists(fn ($q) => $q->from('assignment_sections as x')->whereColumn('x.assignment_id', 'a.id')->where('x.status', 'published'))
            ->orderBy('a.position')->orderBy('a.id')
            ->get(['a.id', 'a.title', 'a.max_points', 'a.category_id']);

        $students = TenantDB::table('enrollments', 'e')
            ->join('sections as s', 's.id', '=', 'e.section_id')
            ->join('users as u', 'u.id', '=', 'e.user_id')
            ->leftJoin('institution_members as m', fn ($j) => $j->on('m.user_id', '=', 'u.id')->on('m.institution_id', '=', 'e.institution_id'))
            ->where('s.course_id', $course->id)
            ->where('e.role', 'student')
            ->where('e.status', 'active')
            ->when($sectionId, fn ($q) => $q->where('e.section_id', $sectionId))
            ->when($onlyUserId, fn ($q) => $q->where('e.user_id', $onlyUserId))
            ->orderBy('u.first_name')->orderBy('u.last_name')
            ->get(['u.id', 'u.first_name', 'u.last_name', 'u.email', 'm.student_code', 'e.section_id', 's.name as section']);

        $cells = TenantDB::table('assignment_sections', 'asec')
            ->join('assignments as a', 'a.id', '=', 'asec.assignment_id')
            ->leftJoin('submissions as sub', 'sub.assignment_section_id', '=', 'asec.id')
            ->leftJoin('grades as g', 'g.submission_id', '=', 'sub.id')
            ->where('a.course_id', $course->id)
            ->where('asec.status', 'published')
            ->get(['asec.id as asec_id', 'asec.section_id', 'asec.assignment_id', 'asec.due_at', 'sub.id as submission_id', 'sub.user_id', 'sub.state', 'sub.due_override_at', 'g.draft_points', 'g.released_points']);

        $publications = [];
        $bySubmission = [];
        foreach ($cells as $cell) {
            $publications[$cell->section_id][$cell->assignment_id] = $cell;
            if ($cell->user_id !== null) {
                $bySubmission[$cell->user_id][$cell->assignment_id] = $cell;
            }
        }

        $categories = [];
        foreach (TenantDB::table('grade_categories')->where('course_id', $course->id)->orderBy('position')->get(['id', 'name', 'weight', 'drop_lowest']) as $c) {
            $categories[] = ['id' => (int) $c->id, 'name' => (string) $c->name, 'weight' => GradebookCalculator::numeric($c->weight) ?? '0', 'drop_lowest' => (int) $c->drop_lowest];
        }

        $scale = [];
        foreach (TenantDB::table('grade_scales')->where('course_id', $course->id)->get(['letter', 'min_percent']) as $step) {
            $scale[] = ['letter' => (string) $step->letter, 'min_percent' => GradebookCalculator::numeric($step->min_percent) ?? '0'];
        }

        $rows = [];
        foreach ($students as $student) {
            $items = [];
            $calcItems = [];

            foreach ($assignments as $a) {
                $pub = $publications[$student->section_id][$a->id] ?? null;

                if ($pub === null) {
                    $items[$a->id] = null;

                    continue;
                }

                $cell = $bySubmission[$student->id][$a->id] ?? null;
                $state = $cell->state ?? 'not_submitted';
                $due = $cell->due_override_at ?? $pub->due_at;
                $missing = $state === 'not_submitted' && $due !== null && CarbonImmutable::parse($due)->lessThan($now);

                $items[$a->id] = [
                    'submissionId' => $cell?->submission_id,
                    'assignmentSectionId' => $pub->asec_id,
                    'state' => $state,
                    'missing' => $missing,
                    'draft' => $cell?->draft_points,
                    'released' => $cell?->released_points,
                ];

                $calcItems[] = [
                    'category_id' => $a->category_id !== null ? (int) $a->category_id : null,
                    'max_points' => GradebookCalculator::numeric($a->max_points),
                    'points' => GradebookCalculator::numeric($cell?->released_points),
                    'excused' => $state === 'excused',
                    'missing' => $missing,
                ];
            }

            $total = $this->calculator->total($categories, $calcItems, $course->countsMissingAsZero());

            $rows[] = [
                'id' => (int) $student->id,
                'name' => trim($student->first_name.' '.$student->last_name),
                'email' => $student->email,
                'studentCode' => $student->student_code,
                'section' => $student->section,
                'items' => $items,
                'percent' => $total['percent'],
                'letter' => $this->calculator->letter($total['percent'], $scale),
            ];
        }

        return [
            'assignments' => $assignments->map(fn ($a) => ['id' => (int) $a->id, 'title' => $a->title, 'maxPoints' => $a->max_points, 'categoryId' => $a->category_id])->values()->all(),
            'students' => $rows,
            'categories' => $categories,
            'scale' => $scale,
        ];
    }
}
