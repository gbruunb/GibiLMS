<?php

namespace App\Modules\Quizzes\Actions;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizOverride;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Quizzes\Models\QuizSettings;
use App\Modules\Submissions\Actions\EnsureSubmission;
use App\Modules\Submissions\Enums\SubmissionState;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Random\Randomizer;

/**
 * Opens an attempt, or returns the one already in progress so a student who
 * lost the connection continues where they were (QUIZ-3). The deadline is set
 * here, on the server, once.
 */
final class StartAttempt
{
    public function __construct(private EnsureSubmission $ensure) {}

    public function handle(AssignmentSection $as, User $student): QuizAttempt
    {
        $settings = QuizSettings::query()->where('assignment_id', $as->assignment_id)->firstOrFail();

        // An attempt on an empty quiz would be used up for nothing.
        if (! QuizQuestion::query()->where('assignment_id', $as->assignment_id)->whereNull('superseded_at')->exists()) {
            throw ValidationException::withMessages(['attempt' => __('This quiz has no questions yet. Try again later.')]);
        }

        $submission = $this->ensure->handle($as, $student);

        return DB::transaction(function () use ($as, $student, $settings, $submission) {
            $open = QuizAttempt::query()->where('submission_id', $submission->id)->whereNull('submitted_at')->lockForUpdate()->first();

            if ($open !== null) {
                return $open;
            }

            if (in_array($submission->state, [SubmissionState::Graded, SubmissionState::Excused], true)) {
                throw ValidationException::withMessages(['attempt' => __('This quiz is already graded, so it cannot be taken again.')]);
            }

            $override = QuizOverride::query()->where('assignment_section_id', $as->id)->where('user_id', $student->id)->first();
            $used = QuizAttempt::query()->where('submission_id', $submission->id)->count();
            $allowed = $settings->max_attempts + ($override->extra_attempts ?? 0);

            if ($used >= $allowed) {
                throw ValidationException::withMessages(['attempt' => __('You have used all :count attempts.', ['count' => $allowed])]);
            }

            $now = CarbonImmutable::now();
            $expires = $settings->time_limit_minutes !== null
                ? $now->addMinutes($settings->time_limit_minutes + ($override->extra_minutes ?? 0))
                : null;

            // Never past the closing time.
            $closesAt = $as->closesAtFor($student);
            if ($closesAt !== null && ($expires === null || $expires->greaterThan($closesAt))) {
                $expires = $closesAt;
            }

            return QuizAttempt::query()->create([
                'submission_id' => $submission->id,
                'number' => $used + 1,
                'started_at' => $now,
                'expires_at' => $expires,
                'layout' => $this->layout($as->assignment_id, $settings),
            ]);
        });
    }

    /**
     * The question set and order this student sees; fixed for the attempt.
     *
     * @return array{questions: list<int>, options: array<int, list<int>>}
     */
    private function layout(int $quizId, QuizSettings $settings): array
    {
        $questions = QuizQuestion::query()->with('options')->where('assignment_id', $quizId)->whereNull('superseded_at')->orderBy('position')->get();
        $ids = $questions->pluck('id')->map(fn ($id) => (int) $id)->all();

        // Randomizer uses a secure engine; shuffle() is predictable.
        $random = new Randomizer;

        if ($settings->shuffle_questions) {
            $ids = $random->shuffleArray($ids);
        }

        $options = [];
        foreach ($questions as $question) {
            $optionIds = $question->options->pluck('id')->map(fn ($id) => (int) $id)->all();

            if ($settings->shuffle_options && $question->type->value !== 'true_false') {
                $optionIds = $random->shuffleArray($optionIds);
            }

            $options[$question->id] = array_values($optionIds);
        }

        return ['questions' => array_values($ids), 'options' => $options];
    }
}
