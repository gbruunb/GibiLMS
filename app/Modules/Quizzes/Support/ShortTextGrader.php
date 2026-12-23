<?php

namespace App\Modules\Quizzes\Support;

use App\Modules\Quizzes\Contracts\QuestionGrader;
use App\Modules\Quizzes\Data\GradeResult;
use App\Modules\Quizzes\Models\QuizQuestion;

/**
 * Short text compared after trimming, folding case and collapsing spaces, so
 * "  Bangkok " matches "bangkok". Thai has no case, so it only trims.
 */
final class ShortTextGrader implements QuestionGrader
{
    public function grade(QuizQuestion $question, mixed $answer): GradeResult
    {
        $normalize = fn (mixed $v) => mb_strtolower(trim((string) preg_replace('/\s+/u', ' ', is_scalar($v) ? (string) $v : '')));
        $given = $normalize($answer);
        $accepted = array_map($normalize, $question->accepted_answers ?? []);

        return GradeResult::points($given !== '' && in_array($given, $accepted, true) ? $question->points : '0.00');
    }
}
