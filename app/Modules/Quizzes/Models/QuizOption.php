<?php

namespace App\Modules\Quizzes\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

/**
 * is_correct never reaches the browser before the key is revealed (QUIZ-8).
 *
 * @property int $id
 * @property int $question_id
 * @property string $option_key Same choice across versions of the question
 * @property string $label
 * @property bool $is_correct
 * @property int $position
 */
#[Fillable(['question_id', 'option_key', 'label', 'is_correct', 'position'])]
#[Hidden(['is_correct'])]
class QuizOption extends Model
{
    use BelongsToInstitution;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['is_correct' => 'boolean'];
    }
}
