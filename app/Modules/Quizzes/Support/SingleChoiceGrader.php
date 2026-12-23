<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Quizzes\Contracts\QuestionGrader;
use App\Modules\Quizzes\Data\GradeResult;
use App\Modules\Quizzes\Models\QuizOption;
use App\Modules\Quizzes\Models\QuizQuestion;

/** One option id; full points when it is the correct one. */
final class SingleChoiceGrader implements QuestionGrader
{
    public function grade(QuizQuestion $question, mixed $answer): GradeResult
    {
        $correct = $question->options->first(fn (QuizOption $o) => $o->is_correct);

        return GradeResult::points($correct !== null && (int) $answer === $correct->id ? $question->points : '0.00');
    }
}
