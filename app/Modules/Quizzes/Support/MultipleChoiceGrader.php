<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Quizzes\Contracts\QuestionGrader;
use App\Modules\Quizzes\Data\GradeResult;
use App\Modules\Quizzes\Models\QuizOption;
use App\Modules\Quizzes\Models\QuizQuestion;

/** A set of option ids; full points only for exactly the correct set. */
final class MultipleChoiceGrader implements QuestionGrader
{
    public function grade(QuizQuestion $question, mixed $answer): GradeResult
    {
        $chosen = collect(is_array($answer) ? $answer : [])->map(fn ($id) => (int) $id)->unique()->sort()->values()->all();
        $correct = $question->options->filter(fn (QuizOption $o) => $o->is_correct)->pluck('id')->sort()->values()->all();

        return GradeResult::points($correct !== [] && $chosen === $correct ? $question->points : '0.00');
    }
}
