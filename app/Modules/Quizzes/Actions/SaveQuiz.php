<?php

namespace App\Modules\Quizzes\Actions;

use App\Models\User;
use App\Modules\Assignments\Actions\SaveAssignment;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Models\Course;
use App\Modules\Quizzes\Enums\RevealMode;
use App\Modules\Quizzes\Models\QuizSettings;
use Illuminate\Support\Facades\DB;

/**
 * A quiz is an assignment of type quiz, so it shares due dates, states, the
 * gradebook and "my work" (spec Quiz section).
 */
final class SaveQuiz
{
    public function __construct(private SaveAssignment $saveAssignment) {}

    /**
     * @param  array<string, mixed>  $data  title, instructions, module_id, category_id, time_limit_minutes, max_attempts, shuffle_questions, shuffle_options, reveal_mode
     */
    public function handle(Course $course, array $data, User $actor, ?Assignment $quiz = null): Assignment
    {
        return DB::transaction(function () use ($course, $data, $actor, $quiz) {
            $assignment = $this->saveAssignment->handle($course, [...$data, 'type' => 'quiz', 'max_points' => $quiz->max_points ?? '0'], $actor, $quiz);

            QuizSettings::query()->updateOrCreate(['assignment_id' => $assignment->id], [
                'time_limit_minutes' => $data['time_limit_minutes'] ?? null,
                'max_attempts' => $data['max_attempts'] ?? 1,
                'shuffle_questions' => (bool) ($data['shuffle_questions'] ?? false),
                'shuffle_options' => (bool) ($data['shuffle_options'] ?? false),
                'reveal_mode' => RevealMode::tryFrom((string) ($data['reveal_mode'] ?? '')) ?? RevealMode::Manual,
            ]);

            return $assignment;
        });
    }
}
