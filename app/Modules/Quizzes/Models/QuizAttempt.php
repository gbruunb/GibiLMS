<?php

namespace App\Modules\Quizzes\Models;

use App\Modules\Submissions\Models\Submission;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $institution_id
 * @property int $submission_id
 * @property int $number
 * @property CarbonImmutable $started_at
 * @property CarbonImmutable|null $expires_at
 * @property CarbonImmutable|null $submitted_at
 * @property string|null $auto_points
 * @property array{questions?: list<int>, options?: array<int, list<int>>} $layout
 * @property-read Submission $submission
 */
#[Fillable(['submission_id', 'number', 'started_at', 'expires_at', 'submitted_at', 'auto_points', 'layout'])]
class QuizAttempt extends Model
{
    use BelongsToInstitution;

    /** Answers arriving this late are still accepted, to cover slow networks (QUIZ-3). */
    public const GRACE_SECONDS = 30;

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'expires_at' => 'datetime',
            'submitted_at' => 'datetime',
            'auto_points' => 'decimal:2',
            'layout' => 'array',
        ];
    }

    public function isOpen(): bool
    {
        return $this->submitted_at === null;
    }

    public function acceptsAnswersAt(CarbonImmutable $now): bool
    {
        return $this->isOpen() && ($this->expires_at === null || $now->lessThanOrEqualTo($this->expires_at->addSeconds(self::GRACE_SECONDS)));
    }

    /**
     * @return BelongsTo<Submission, $this>
     */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    /**
     * @return HasMany<QuizAnswer, $this>
     */
    public function answers(): HasMany
    {
        return $this->hasMany(QuizAnswer::class, 'attempt_id');
    }
}
