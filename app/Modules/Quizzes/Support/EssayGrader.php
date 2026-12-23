<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Quizzes\Contracts\QuestionGrader;
use App\Modules\Quizzes\Data\GradeResult;
use App\Modules\Quizzes\Models\QuizQuestion;

/** Essays go to the grading page (QUIZ-6). */
final class EssayGrader implements QuestionGrader
{
    public function grade(QuizQuestion $question, mixed $answer): GradeResult
    {
        return GradeResult::needsReview();
    }
}
