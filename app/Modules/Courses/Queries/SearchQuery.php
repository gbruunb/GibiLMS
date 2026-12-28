<?php

namespace App\Modules\Courses\Queries;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\Material;
use App\Modules\Assignments\Support\VisibleAssignments;
use App\Support\Tenancy\TenantDB;
use Illuminate\Database\Query\Builder;

/**
 * SRCH-1: assignments, materials, announcements and file names across every
 * course the user can see, in all their institutions. ILIKE uses the pg_trgm
 * indexes, which work for Thai without word splitting.
 */
final class SearchQuery
{
    private const LIMIT = 20;

    /**
     * @return array{assignments: array<int, array<string, mixed>>, materials: array<int, array<string, mixed>>, announcements: array<int, array<string, mixed>>, files: array<int, array<string, mixed>>}
     */
    public function handle(User $user, string $term): array
    {
        $like = '%'.addcslashes($term, '%_\\').'%';

        // Sections the user belongs to, and the role in each.
        $sections = TenantDB::forMemberships($user, 'enrollments', 'e')
            ->join('sections as s', 's.id', '=', 'e.section_id')
            ->join('courses as c', 'c.id', '=', 's.course_id')
            ->join('institutions as i', 'i.id', '=', 'e.institution_id')
            ->where('e.user_id', $user->id)->where('e.status', 'active')
            ->get(['e.section_id', 'e.role', 's.course_id', 's.name as section_name', 'c.code', 'c.title as course_title', 'i.slug', 'i.name as institution']);

        $sectionIds = $sections->pluck('section_id')->all();
        $staffSectionIds = $sections->whereIn('role', ['instructor', 'ta'])->pluck('section_id')->all();
        $staffCourseIds = $sections->whereIn('role', ['instructor', 'ta'])->pluck('course_id')->map(fn ($id) => (int) $id)->unique()->values()->all();
        $courseIds = $sections->pluck('course_id')->unique()->all();
        $bySection = $sections->keyBy('section_id');
        $byCourse = $sections->keyBy('course_id');

        $assignments = TenantDB::forMemberships($user, 'assignment_sections', 'asec')
            ->join('assignments as a', 'a.id', '=', 'asec.assignment_id')
            ->whereIn('asec.section_id', $sectionIds)
            ->where(fn ($q) => $q->where('asec.status', 'published')->orWhereIn('asec.section_id', $staffSectionIds))
            ->where('a.title', 'ilike', $like)
            ->orderByDesc('asec.due_at')->limit(self::LIMIT)
            ->get(['asec.id', 'asec.section_id', 'a.title', 'a.type', 'asec.due_at'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'title' => $r->title,
                'type' => $r->type,
                ...$this->context($bySection->get($r->section_id)),
                // A teacher of two sections gets one row per section: name it.
                'section' => (string) ($bySection->get($r->section_id)->section_name ?? ''),
                'dueAt' => $r->due_at,
                'url' => route('assignments.show', ['institution' => $bySection->get($r->section_id)->slug, 'assignmentSection' => $r->id]),
            ])->values()->all();

        $materials = TenantDB::forMemberships($user, 'materials', 'm')
            ->whereIn('m.course_id', $courseIds)
            // Drafts stay off search; the staff find them on the course page.
            ->whereNotNull('m.published_at')
            ->where(fn ($q) => $this->materialForSections($q, $sectionIds, $staffCourseIds))
            ->where(fn ($q) => $q->where('m.title', 'ilike', $like)->orWhere('m.body', 'ilike', $like))
            ->limit(self::LIMIT)->get(['m.id', 'm.course_id', 'm.title'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'title' => $r->title,
                ...$this->context($byCourse->get($r->course_id)),
                'url' => route('materials.show', ['institution' => $byCourse->get($r->course_id)->slug, 'material' => $r->id]),
            ])->values()->all();

        $announcements = TenantDB::forMemberships($user, 'announcements', 'an')
            ->whereIn('an.section_id', $sectionIds)
            ->where('an.body', 'ilike', $like)
            ->orderByDesc('an.created_at')->limit(self::LIMIT)
            ->get(['an.id', 'an.section_id', 'an.body', 'an.created_at'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'title' => mb_strimwidth((string) $r->body, 0, 120, '...'),
                ...$this->context($bySection->get($r->section_id)),
                'section' => (string) ($bySection->get($r->section_id)->section_name ?? ''),
                'at' => $r->created_at,
                'url' => route('sections.show', ['institution' => $bySection->get($r->section_id)->slug, 'section' => $r->section_id]),
            ])->values()->all();

        // File names on assignment materials the user can see.
        $files = TenantDB::forMemberships($user, 'attachments', 'at')
            ->join('files as f', 'f.id', '=', 'at.file_id')
            ->join('assignments as a', function ($j) {
                $j->on('a.id', '=', 'at.attachable_id')->where('at.attachable_type', '=', (new Assignment)->getMorphClass());
            })
            ->whereIn('a.course_id', $courseIds)
            ->tap(fn ($q) => VisibleAssignments::constrain($q, 'a', array_values(array_map('intval', $sectionIds)), array_values($staffCourseIds)))
            ->where('f.original_name', 'ilike', $like)
            ->limit(self::LIMIT)->get(['f.id', 'f.original_name', 'a.course_id', 'f.size'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'title' => $r->original_name,
                ...$this->context($byCourse->get($r->course_id)),
                'size' => (int) $r->size,
                'url' => route('files.download', ['institution' => $byCourse->get($r->course_id)->slug, 'file' => $r->id]),
            ])->values()->all();

        // And files in published materials (drafts stay with the staff).
        $materialFiles = TenantDB::forMemberships($user, 'attachments', 'at')
            ->join('files as f', 'f.id', '=', 'at.file_id')
            ->join('materials as m', function ($j) {
                $j->on('m.id', '=', 'at.attachable_id')->where('at.attachable_type', '=', (new Material)->getMorphClass());
            })
            ->whereIn('m.course_id', $courseIds)
            ->whereNotNull('m.published_at')
            ->where(fn ($q) => $this->materialForSections($q, $sectionIds, $staffCourseIds))
            ->where('f.original_name', 'ilike', $like)
            ->limit(self::LIMIT)->get(['f.id', 'f.original_name', 'm.course_id', 'f.size'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'title' => $r->original_name,
                ...$this->context($byCourse->get($r->course_id)),
                'size' => (int) $r->size,
                'url' => route('files.download', ['institution' => $byCourse->get($r->course_id)->slug, 'file' => $r->id]),
            ])->values()->all();

        $files = collect([...$files, ...$materialFiles])->unique('id')->take(self::LIMIT)->values()->all();

        return compact('assignments', 'materials', 'announcements', 'files');
    }

    /**
     * A material meant for every section, for one of the user's sections, or
     * in a course the user teaches.
     *
     * @param  array<mixed>  $sectionIds
     * @param  array<int>  $staffCourseIds
     */
    private function materialForSections(Builder $query, array $sectionIds, array $staffCourseIds): void
    {
        $query->whereNull('m.section_ids')->orWhereIn('m.course_id', $staffCourseIds);

        foreach ($sectionIds as $id) {
            $query->orWhereJsonContains('m.section_ids', (int) $id);
        }
    }

    /**
     * The course and institution a hit belongs to, as two fields the page
     * lays out side by side.
     *
     * @return array{context: string, institution: string}
     */
    private function context(?\stdClass $row): array
    {
        return [
            'context' => $row ? trim("{$row->code} {$row->course_title}") : '',
            'institution' => $row ? (string) $row->institution : '',
        ];
    }
}
