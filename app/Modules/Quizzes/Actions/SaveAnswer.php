<?php

namespace App\Modules\Quizzes\Actions;

use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

/**
 * Saves one answer the moment it is given (QUIZ-4). The returned saved_at is
 * what the screen shows as "saved"; nothing is shown as saved unless it is.
 */
final class SaveAnswer
{
    public function handle(QuizAttempt $attempt, int $questionId, mixed $answer): QuizAnswer
    {
        $now = CarbonImmutable::now();

        if (! $attempt->acceptsAnswersAt($now)) {
            throw ValidationException::withMessages(['answer' => __('Time is up. Your saved answers were submitted.')]);
        }

        if (! in_array($questionId, $attempt->layout['questions'] ?? [], true)) {
            throw ValidationException::withMessages(['answer' => __('This question is not part of your attempt.')]);
        }

        return QuizAnswer::query()->updateOrCreate(
            ['attempt_id' => $attempt->id, 'question_id' => $questionId],
            ['answer' => $answer, 'saved_at' => $now],
        );
    }
}
