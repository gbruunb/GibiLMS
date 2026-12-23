<?php

namespace App\Modules\Quizzes\Contracts;

use App\Modules\Quizzes\Data\GradeResult;
use App\Modules\Quizzes\Models\QuizQuestion;

/**
 * One class per question type (Open/Closed): a new type adds a class.
 */
interface QuestionGrader
{
    public function grade(QuizQuestion $question, mixed $answer): GradeResult;
}
