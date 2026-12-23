<?php

namespace App\Modules\Quizzes\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Extra time or attempts for one student (QUIZ-9).
 *
 * @property int $id
 * @property int $assignment_section_id
 * @property int $user_id
 * @property int $extra_minutes
 * @property int $extra_attempts
 */
#[Fillable(['assignment_section_id', 'user_id', 'extra_minutes', 'extra_attempts'])]
class QuizOverride extends Model
{
    use BelongsToInstitution;
}
