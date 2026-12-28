<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Grading\Support\GradebookCalculator;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizQuestion;
use BcMath\Number;

/**
 * What an attempt is worth towards the quiz as it is now: auto points plus
 * essay points. A question deleted since then does not count, and none counts
 * for more than its current points, so the total never passes the quiz's
 * maximum (which is the sum of its current questions).
 */
final class AttemptScore
{
    public static function total(QuizAttempt $attempt): Number
    {
        $answers = QuizAnswer::query()->with('question')->where('attempt_id', $attempt->id)->get();
        $current = QuizQuestion::query()
            ->whereIn('question_key', $answers->map(fn (QuizAnswer $a) => $a->question->question_key))
            ->whereNull('superseded_at')
            ->pluck('points', 'question_key');
        $total = new Number('0');

        foreach ($answers as $answer) {
            $max = new Number(GradebookCalculator::numeric($current->get($answer->question->question_key)) ?? '0');
            $points = new Number(GradebookCalculator::numeric($answer->points) ?? '0');
            $total = $total + ($points > $max ? $max : $points);
        }

        return $total;
    }
}
