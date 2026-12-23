<?php

namespace App\Modules\Quizzes\Models;

use App\Modules\Quizzes\Enums\QuestionType;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One version of a question. Editing after someone started creates a new row
 * with the same question_key and the old one is superseded (QUIZ-10).
 *
 * @property int $id
 * @property int $assignment_id
 * @property string $question_key
 * @property int $version
 * @property QuestionType $type
 * @property string $prompt
 * @property int|null $image_file_id
 * @property string $points
 * @property int $position
 * @property list<string>|null $accepted_answers
 * @property CarbonImmutable|null $superseded_at
 * @property-read Collection<int, QuizOption> $options
 */
#[Fillable(['assignment_id', 'question_key', 'version', 'type', 'prompt', 'image_file_id', 'points', 'position', 'accepted_answers', 'superseded_at'])]
#[Hidden(['accepted_answers'])]
class QuizQuestion extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return [
            'type' => QuestionType::class,
            'points' => 'decimal:2',
            'accepted_answers' => 'array',
            'superseded_at' => 'datetime',
        ];
    }

    /**
     * @return HasMany<QuizOption, $this>
     */
    public function options(): HasMany
    {
        return $this->hasMany(QuizOption::class, 'question_id')->orderBy('position');
    }
}
