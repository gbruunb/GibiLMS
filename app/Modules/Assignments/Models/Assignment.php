<?php

namespace App\Modules\Assignments\Models;

use App\Modules\Assignments\Enums\AssignmentType;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Grading\Models\GradeCategory;
use App\Modules\Grading\Models\Rubric;
use App\Modules\Integrations\Models\Attachment;
use App\Support\Tenancy\BelongsToInstitution;
use Database\Factories\AssignmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Shared content, published to sections through AssignmentSection (CNT-2).
 *
 * @property int $id
 * @property int $institution_id
 * @property int $course_id
 * @property int|null $module_id
 * @property int|null $category_id
 * @property AssignmentType $type
 * @property string $title
 * @property string|null $instructions
 * @property string|null $max_points
 * @property int $position
 * @property-read Course $course
 * @property-read Rubric|null $rubric
 * @property-read GradeCategory|null $category
 */
#[Fillable(['course_id', 'module_id', 'category_id', 'type', 'title', 'instructions', 'max_points', 'position', 'author_id'])]
#[UseFactory(AssignmentFactory::class)]
class Assignment extends Model
{
    use BelongsToInstitution;

    /** @use HasFactory<AssignmentFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['type' => AssignmentType::class, 'max_points' => 'decimal:2'];
    }

    /**
     * @return BelongsTo<Course, $this>
     */
    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    /**
     * @return BelongsTo<CourseModule, $this>
     */
    public function module(): BelongsTo
    {
        return $this->belongsTo(CourseModule::class, 'module_id');
    }

    /**
     * @return BelongsTo<GradeCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(GradeCategory::class, 'category_id');
    }

    /**
     * @return HasMany<AssignmentSection, $this>
     */
    public function assignmentSections(): HasMany
    {
        return $this->hasMany(AssignmentSection::class);
    }

    /**
     * @return HasOne<Rubric, $this>
     */
    public function rubric(): HasOne
    {
        return $this->hasOne(Rubric::class);
    }

    /**
     * @return MorphMany<Attachment, $this>
     */
    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->orderBy('position');
    }
}
