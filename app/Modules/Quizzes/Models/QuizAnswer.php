<?php

namespace App\Modules\Quizzes\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $attempt_id
 * @property int $question_id
 * @property mixed $answer
 * @property string|null $points
 * @property bool $needs_review
 * @property CarbonImmutable $saved_at
 * @property-read QuizQuestion $question
 */
#[Fillable(['attempt_id', 'question_id', 'answer', 'points', 'needs_review', 'saved_at'])]
class QuizAnswer extends Model
{
    use BelongsToInstitution;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['answer' => 'json', 'points' => 'decimal:2', 'needs_review' => 'boolean', 'saved_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<QuizQuestion, $this>
     */
    public function question(): BelongsTo
    {
        return $this->belongsTo(QuizQuestion::class);
    }
}
