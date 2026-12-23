<?php

namespace App\Modules\Quizzes\Actions;

use App\Models\User;
use App\Modules\Grading\Actions\RecordDraftGrade;
use App\Modules\Grading\Support\GradebookCalculator;
use App\Modules\Quizzes\Events\QuizAttemptSubmitted;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Quizzes\Support\QuestionGraderRegistry;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use BcMath\Number;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Hands in an attempt with the last saved answers, by the student or the
 * scheduler when time runs out (QUIZ-5). Objective questions are graded at
 * once; essays wait for the grader (QUIZ-6). Scores stay drafts until released.
 */
final class SubmitAttempt
{
    public function __construct(
        private QuestionGraderRegistry $graders,
        private SubmissionStateMachine $machine,
        private RecordDraftGrade $draft,
    ) {}

    public function handle(QuizAttempt $attempt, ?User $actor): QuizAttempt
    {
        return DB::transaction(function () use ($attempt, $actor) {
            /** @var QuizAttempt $locked */
            $locked = QuizAttempt::query()->lockForUpdate()->findOrFail($attempt->id);

            if (! $locked->isOpen()) {
                return $locked;
            }

            $total = $this->gradeAnswers($locked);
            $now = CarbonImmutable::now();
            $locked->update([
                'submitted_at' => $locked->expires_at !== null && $now->greaterThan($locked->expires_at) ? $locked->expires_at : $now,
                'auto_points' => $total->round(2)->value,
            ]);

            $submission = $locked->submission;
            $transition = match ($submission->state) {
                SubmissionState::NotSubmitted => Transition::Submit,
                SubmissionState::Returned => Transition::Resubmit,
                default => null,
            };

            if ($transition !== null) {
                $this->machine->apply($submission, $transition, $actor, meta: ['quiz_attempt' => $locked->number, 'auto' => $actor === null]);
            }

            $student = $submission->user;
            $this->draft->handle($submission, self::attemptTotal($locked)->round(2)->value, $actor ?? $student, $actor === null ? 'quiz_auto_submit' : 'quiz_submit');

            QuizAttemptSubmitted::dispatch($locked);

            return $locked;
        });
    }

    /**
     * Grades every question in the attempt. Unanswered objective questions score 0.
     */
    public function gradeAnswers(QuizAttempt $attempt): Number
    {
        $questions = QuizQuestion::query()->with('options')->whereIn('id', $attempt->layout['questions'] ?? [])->get()->keyBy('id');
        $answers = QuizAnswer::query()->where('attempt_id', $attempt->id)->get()->keyBy('question_id');
        $total = new Number('0');

        foreach ($questions as $question) {
            $answer = $answers->get($question->id);
            $result = $this->graders->for($question->type)->grade($question, $answer?->answer);

            QuizAnswer::query()->updateOrCreate(
                ['attempt_id' => $attempt->id, 'question_id' => $question->id],
                [
                    'answer' => $answer?->answer,
                    'points' => $result->points,
                    'needs_review' => $result->needsReview,
                    'saved_at' => $answer->saved_at ?? CarbonImmutable::now(),
                ],
            );

            if ($result->points !== null) {
                $total = $total + new Number(GradebookCalculator::numeric($result->points) ?? '0');
            }
        }

        return $total;
    }

    /** Auto points plus any essay points a grader gave. */
    public static function attemptTotal(QuizAttempt $attempt): Number
    {
        return QuizAnswer::query()->where('attempt_id', $attempt->id)->pluck('points')
            ->reduce(fn (Number $sum, $p) => $sum + new Number(GradebookCalculator::numeric($p) ?? '0'), new Number('0'));
    }
}
