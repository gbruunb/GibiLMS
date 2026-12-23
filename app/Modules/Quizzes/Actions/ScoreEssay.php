<?php

namespace App\Modules\Quizzes\Actions;

use App\Models\User;
use App\Modules\Grading\Actions\RecordDraftGrade;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ScoreEssay
{
    public function __construct(private RecordDraftGrade $draft) {}

    public function handle(QuizAnswer $answer, string $points, User $grader): void
    {
        if ((float) $points < 0 || (float) $points > (float) $answer->question->points) {
            throw ValidationException::withMessages(['points' => __('Points must be between 0 and :max.', ['max' => $answer->question->points])]);
        }

        DB::transaction(function () use ($answer, $points, $grader) {
            $answer->update(['points' => $points, 'needs_review' => false]);
            $attempt = QuizAttempt::query()->findOrFail($answer->attempt_id);
            $this->draft->handle($attempt->submission, SubmitAttempt::attemptTotal($attempt)->round(2)->value, $grader, 'essay');
        });
    }
}
