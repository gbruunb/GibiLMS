<?php

namespace App\Modules\Courses\Models;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Institutions\Models\Term;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Database\Factories\SectionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $institution_id
 * @property int $course_id
 * @property int|null $term_id
 * @property string $name
 * @property string $join_code
 * @property bool $join_code_enabled
 * @property CarbonImmutable|null $archived_at
 * @property-read Course $course
 */
#[Fillable(['course_id', 'term_id', 'name', 'join_code', 'join_code_enabled', 'archived_at'])]
#[UseFactory(SectionFactory::class)]
class Section extends Model
{
    use BelongsToInstitution;

    /** @use HasFactory<SectionFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['join_code_enabled' => 'boolean', 'archived_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Course, $this>
     */
    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    /**
     * @return BelongsTo<Term, $this>
     */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }

    /**
     * @return HasMany<Enrollment, $this>
     */
    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    /**
     * @return BelongsToMany<User, $this>
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'enrollments')
            ->withPivot(['role', 'status'])
            ->wherePivot('status', 'active');
    }

    /**
     * @return HasMany<AssignmentSection, $this>
     */
    public function assignmentSections(): HasMany
    {
        return $this->hasMany(AssignmentSection::class);
    }

    /**
     * @return HasMany<Announcement, $this>
     */
    public function announcements(): HasMany
    {
        return $this->hasMany(Announcement::class);
    }
}
