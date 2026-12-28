<?php

namespace App\Modules\Quizzes\Actions;

use App\Models\User;
use App\Modules\Grading\Actions\RecordDraftGrade;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Support\AttemptScore;
use App\Modules\Submissions\Models\Submission;

/**
 * The draft grade of a quiz always comes from the student's latest submitted
 * attempt, whichever attempt was just marked.
 */
final class RecordQuizDraft
{
    public function __construct(private RecordDraftGrade $draft) {}

    public function handle(Submission $submission, User $grader, string $reason): void
    {
        $latest = QuizAttempt::query()
            ->where('submission_id', $submission->id)
            ->whereNotNull('submitted_at')
            ->orderByDesc('number')
            ->first();

        if ($latest !== null) {
            $this->draft->handle($submission, AttemptScore::total($latest)->round(2)->value, $grader, $reason);
        }
    }
}
