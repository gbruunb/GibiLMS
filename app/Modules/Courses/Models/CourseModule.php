<?php

namespace App\Modules\Courses\Models;

use App\Modules\Assignments\Models\Assignment;
use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A unit or week of a course (CNT-1).
 *
 * @property int $id
 * @property int $institution_id
 * @property int $course_id
 * @property string $title
 * @property int $position
 */
#[Table('modules')]
#[Fillable(['course_id', 'title', 'position'])]
class CourseModule extends Model
{
    use BelongsToInstitution;

    /**
     * @return BelongsTo<Course, $this>
     */
    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    /**
     * @return HasMany<Assignment, $this>
     */
    public function assignments(): HasMany
    {
        return $this->hasMany(Assignment::class, 'module_id')->orderBy('position');
    }
}
