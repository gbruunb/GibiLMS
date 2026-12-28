<?php

namespace App\Modules\Assignments\Support;

use App\Modules\Assignments\Enums\PublishStatus;
use Illuminate\Database\Query\Builder;

/**
 * Which assignments someone may see: the staff of a course all of them,
 * students only those published to a section they are in. Search and file
 * downloads both ask here, so a draft's files cannot leak through either.
 */
final class VisibleAssignments
{
    /**
     * @param  string  $alias  How the assignments table is named in the query.
     * @param  list<int>  $sectionIds  Sections the person is in.
     * @param  list<int>  $staffCourseIds  Courses they teach or assist in.
     */
    public static function constrain(Builder $query, string $alias, array $sectionIds, array $staffCourseIds): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->whereIn("{$alias}.course_id", $staffCourseIds)
            ->orWhereExists(fn (Builder $p) => $p->from('assignment_sections as visible')
                ->whereColumn('visible.assignment_id', "{$alias}.id")
                ->whereIn('visible.section_id', $sectionIds)
                ->where('visible.status', PublishStatus::Published->value)));
    }
}
