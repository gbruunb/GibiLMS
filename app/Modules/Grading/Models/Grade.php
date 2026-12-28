<?php

namespace App\Modules\Grading\Models;

use App\Models\User;
use App\Modules\Submissions\Models\Submission;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Students only see released_points (GRD-2).
 *
 * @property int $id
 * @property int $submission_id
 * @property string|null $draft_points
 * @property string|null $released_points
 * @property CarbonImmutable|null $released_at
 * @property list<array{title: string, description: string|null, max: string, points: string, level: string|null, comment: string|null}>|null $released_rubric
 * @property int|null $grader_id
 * @property-read Submission $submission
 */
#[Fillable(['submission_id', 'draft_points', 'released_points', 'released_at', 'released_rubric', 'grader_id'])]
class Grade extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return [
            'draft_points' => 'decimal:2',
            'released_points' => 'decimal:2',
            'released_at' => 'datetime',
            'released_rubric' => 'array',
        ];
    }

    /**
     * @return BelongsTo<Submission, $this>
     */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function grader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'grader_id');
    }

    /**
     * @return HasMany<GradeRevision, $this>
     */
    public function revisions(): HasMany
    {
        return $this->hasMany(GradeRevision::class)->orderByDesc('id');
    }
}
