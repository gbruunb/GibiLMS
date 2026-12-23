<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Quizzes\Contracts\QuestionGrader;
use App\Modules\Quizzes\Enums\QuestionType;

/** Picks the grader for a question type. */
final class QuestionGraderRegistry
{
    public function for(QuestionType $type): QuestionGrader
    {
        return match ($type) {
            QuestionType::SingleChoice, QuestionType::TrueFalse => new SingleChoiceGrader,
            QuestionType::MultipleChoice => new MultipleChoiceGrader,
            QuestionType::ShortText => new ShortTextGrader,
            QuestionType::Essay => new EssayGrader,
        };
    }
}
