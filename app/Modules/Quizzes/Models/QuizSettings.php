<?php

namespace App\Modules\Quizzes\Models;

use App\Modules\Quizzes\Enums\RevealMode;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $assignment_id
 * @property int|null $time_limit_minutes
 * @property int $max_attempts
 * @property bool $shuffle_questions
 * @property bool $shuffle_options
 * @property RevealMode $reveal_mode
 * @property CarbonImmutable|null $revealed_at
 */
#[Table('quiz_settings')]
#[Fillable(['assignment_id', 'time_limit_minutes', 'max_attempts', 'shuffle_questions', 'shuffle_options', 'reveal_mode', 'revealed_at'])]
class QuizSettings extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return [
            'shuffle_questions' => 'boolean',
            'shuffle_options' => 'boolean',
            'reveal_mode' => RevealMode::class,
            'revealed_at' => 'datetime',
        ];
    }
}
