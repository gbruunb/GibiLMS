<?php

namespace App\Modules\Courses\Models;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Grading\Models\GradeCategory;
use App\Modules\Grading\Models\GradeScale;
use App\Support\Tenancy\BelongsToInstitution;
use Database\Factories\CourseFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Shared content. Learners and due dates live on sections (CLS-3).
 *
 * @property int $id
 * @property int $institution_id
 * @property string $code
 * @property string $title
 * @property int $owner_id
 * @property array<string, mixed> $settings
 */
#[Fillable(['code', 'title', 'owner_id', 'settings'])]
#[UseFactory(CourseFactory::class)]
class Course extends Model
{
    use BelongsToInstitution;

    /** @use HasFactory<CourseFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['settings' => 'array'];
    }

    public function countsMissingAsZero(): bool
    {
        return (bool) ($this->settings['count_missing_as_zero'] ?? false);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /**
     * @return HasMany<Section, $this>
     */
    public function sections(): HasMany
    {
        return $this->hasMany(Section::class);
    }

    /**
     * @return HasMany<CourseModule, $this>
     */
    public function modules(): HasMany
    {
        return $this->hasMany(CourseModule::class)->orderBy('position');
    }

    /**
     * @return HasMany<Assignment, $this>
     */
    public function assignments(): HasMany
    {
        return $this->hasMany(Assignment::class);
    }

    /**
     * @return HasMany<GradeCategory, $this>
     */
    public function gradeCategories(): HasMany
    {
        return $this->hasMany(GradeCategory::class)->orderBy('position');
    }

    /**
     * @return HasMany<GradeScale, $this>
     */
    public function gradeScales(): HasMany
    {
        return $this->hasMany(GradeScale::class)->orderByDesc('min_percent');
    }
}
