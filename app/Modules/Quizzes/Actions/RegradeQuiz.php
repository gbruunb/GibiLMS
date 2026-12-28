<?php

namespace App\Modules\Quizzes\Actions;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Quizzes\Support\AnswerTranslator;
use App\Modules\Quizzes\Support\AttemptScore;
use App\Modules\Quizzes\Support\QuestionGraderRegistry;
use Illuminate\Support\Facades\DB;

/**
 * Re-marks every submitted attempt against the current version of each
 * question (QUIZ-10). The earlier scores stay in grade_revisions.
 */
final class RegradeQuiz
{
    public function __construct(private QuestionGraderRegistry $graders, private RecordQuizDraft $draft) {}

    public function handle(Assignment $quiz, User $actor): int
    {
        $current = QuizQuestion::query()->with('options')->where('assignment_id', $quiz->id)->whereNull('superseded_at')->get()->keyBy('question_key');
        $attempts = QuizAttempt::query()
            ->with('submission')
            ->whereNotNull('submitted_at')
            ->whereHas('submission.assignmentSection', fn ($q) => $q->where('assignment_id', $quiz->id))
            ->orderBy('submission_id')->orderBy('number')
            ->get();

        DB::transaction(function () use ($attempts, $current, $actor) {
            foreach ($attempts as $attempt) {
                foreach (QuizAnswer::query()->with('question.options')->where('attempt_id', $attempt->id)->get() as $answer) {
                    $latest = $current->get($answer->question->question_key);

                    if ($latest === null || $latest->type->value === 'essay') {
                        continue;
                    }

                    $result = $this->graders->for($latest->type)->grade($latest, AnswerTranslator::translate($answer->question, $latest, $answer->answer));
                    $answer->update(['points' => $result->points, 'needs_review' => $result->needsReview]);
                }

                $attempt->update(['auto_points' => AttemptScore::total($attempt)->round(2)->value]);
            }

            foreach ($attempts->unique('submission_id') as $attempt) {
                $this->draft->handle($attempt->submission, $actor, 'regrade');
            }
        });

        return $attempts->count();
    }
}
