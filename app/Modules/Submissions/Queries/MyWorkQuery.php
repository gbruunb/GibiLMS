<?php

namespace App\Modules\Submissions\Queries;

use App\Models\User;
use App\Support\Tenancy\TenantDB;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * "งานของฉัน" across every course and institution of the user (TODO-1, TEN-8),
 * and the instructor's to-review list (TODO-2). Query Builder per spec.
 */
final class MyWorkQuery
{
    /**
     * @return array<int, array<string, mixed>>
     */
    public function forStudent(User $user): array
    {
        $now = CarbonImmutable::now();

        return TenantDB::forMemberships($user, 'enrollments', 'e')
            ->join('assignment_sections as asec', function ($join) {
                $join->on('asec.section_id', '=', 'e.section_id')->where('asec.status', '=', 'published');
            })
            ->join('assignments as a', 'a.id', '=', 'asec.assignment_id')
            ->join('sections as s', 's.id', '=', 'e.section_id')
            ->join('courses as c', 'c.id', '=', 's.course_id')
            ->join('institutions as i', 'i.id', '=', 'e.institution_id')
            ->leftJoin('submissions as sub', function ($join) use ($user) {
                $join->on('sub.assignment_section_id', '=', 'asec.id')->where('sub.user_id', '=', $user->id);
            })
            ->leftJoin('submission_versions as v', 'v.id', '=', 'sub.current_version_id')
            ->leftJoin('grades as g', 'g.submission_id', '=', 'sub.id')
            ->where('e.user_id', $user->id)
            ->where('e.status', 'active')
            ->where('e.role', 'student')
            ->whereNull('s.archived_at')
            ->orderByRaw('coalesce(sub.due_override_at, asec.due_at) is null, coalesce(sub.due_override_at, asec.due_at)')
            ->get([
                'asec.id as assignment_section_id', 'a.title', 'a.type', 'a.max_points',
                'c.code as course_code', 'c.title as course_title',
                'i.id as institution_id', 'i.slug as institution_slug', 'i.name as institution_name',
                'sub.state', 'v.submitted_at',
                'g.released_points',
                DB::raw('coalesce(sub.due_override_at, asec.due_at) as due_at'),
            ])
            ->map(function ($row) use ($now) {
                $state = $row->state ?? 'not_submitted';
                $due = $row->due_at ? CarbonImmutable::parse($row->due_at) : null;

                return [
                    'assignmentSectionId' => (int) $row->assignment_section_id,
                    'title' => $row->title,
                    'type' => $row->type,
                    'course' => trim($row->course_code.' '.$row->course_title),
                    'institution' => ['id' => (int) $row->institution_id, 'slug' => $row->institution_slug, 'name' => $row->institution_name],
                    'dueAt' => $due?->toIso8601String(),
                    'state' => $state,
                    'late' => $due !== null && $row->submitted_at !== null && CarbonImmutable::parse($row->submitted_at)->greaterThan($due),
                    'missing' => $state === 'not_submitted' && $due !== null && $due->lessThan($now),
                    'releasedPoints' => $row->released_points,
                    'maxPoints' => $row->max_points,
                    'group' => match ($state) {
                        'not_submitted', 'returned' => 'todo',
                        'submitted' => 'submitted',
                        default => 'done',
                    },
                    'url' => route('assignments.show', ['institution' => $row->institution_slug, 'assignmentSection' => $row->assignment_section_id]),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Assignments with work waiting for grading, most waiting first (TODO-2).
     *
     * @return array<int, array<string, mixed>>
     */
    public function toReview(User $user): array
    {
        return TenantDB::forMemberships($user, 'enrollments', 'e')
            ->join('assignment_sections as asec', 'asec.section_id', '=', 'e.section_id')
            ->join('assignments as a', 'a.id', '=', 'asec.assignment_id')
            ->join('sections as s', 's.id', '=', 'e.section_id')
            ->join('courses as c', 'c.id', '=', 's.course_id')
            ->join('institutions as i', 'i.id', '=', 'e.institution_id')
            ->join('submissions as sub', function ($join) {
                $join->on('sub.assignment_section_id', '=', 'asec.id')->where('sub.state', '=', 'submitted');
            })
            ->where('e.user_id', $user->id)
            ->where('e.status', 'active')
            ->whereIn('e.role', ['instructor', 'ta'])
            ->groupBy('asec.id', 'a.title', 'c.code', 's.name', 'i.slug', 'i.name', 'asec.due_at')
            ->orderByRaw('count(sub.id) desc')
            ->get(['asec.id', 'a.title', 'c.code', 's.name as section', 'i.slug', 'i.name as institution', 'asec.due_at', DB::raw('count(sub.id) as waiting')])
            ->map(fn ($row) => [
                'assignmentSectionId' => (int) $row->id,
                'title' => $row->title,
                'course' => $row->code.' '.$row->section,
                'institution' => $row->institution,
                'waiting' => (int) $row->waiting,
                'dueAt' => $row->due_at ? CarbonImmutable::parse($row->due_at)->toIso8601String() : null,
                'url' => route('grading.index', ['institution' => $row->slug, 'assignmentSection' => $row->id]),
            ])
            ->values()
            ->all();
    }
}
