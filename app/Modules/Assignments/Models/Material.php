<?php

namespace App\Modules\Assignments\Models;

use App\Models\User;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Integrations\Models\Attachment;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Something to read or open, not to hand in: notes, slides, links. Grouped in
 * the same units as assignments, and seen by every section of the course
 * once published.
 *
 * @property int $id
 * @property int $institution_id
 * @property int $course_id
 * @property int|null $module_id
 * @property string $title
 * @property string|null $body
 * @property int $position
 * @property int|null $author_id
 * @property CarbonImmutable|null $published_at
 * @property CarbonImmutable $updated_at
 * @property-read Course $course
 * @property-read CourseModule|null $module
 */
#[Table('materials')]
#[Fillable(['course_id', 'module_id', 'title', 'body', 'position', 'author_id', 'published_at'])]
class Material extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return [
            'published_at' => 'datetime',
        ];
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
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
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    /**
     * @return MorphMany<Attachment, $this>
     */
    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->orderBy('position');
    }
}
