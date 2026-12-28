<?php

namespace App\Modules\Quizzes\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Quizzes\Actions\ScoreEssay;
use App\Modules\Quizzes\Data\QuizPresenter;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizOverride;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Staff view of one attempt: every answer with the key, essay scoring (QUIZ-6),
 * and per-student extra time or attempts (QUIZ-9).
 */
final class QuizGradingController extends Controller
{
    public function show(QuizAttempt $attempt): Response
    {
        $this->authorize('grade', $attempt);
        $submission = $attempt->submission;
        $as = $submission->assignmentSection;
        $override = QuizOverride::query()->where('assignment_section_id', $as->id)->where('user_id', $submission->user_id)->first();

        return Inertia::render('quizzes/grade', [
            'attempt' => [
                'id' => $attempt->id,
                'number' => $attempt->number,
                'startedAt' => $attempt->started_at->toIso8601String(),
                'submittedAt' => $attempt->submitted_at?->toIso8601String(),
                'autoPoints' => $attempt->auto_points,
            ],
            'student' => ['id' => $submission->user_id, 'name' => $submission->user->name],
            'submissionId' => $submission->id,
            'quiz' => ['title' => $as->assignment->title, 'maxPoints' => $as->assignment->max_points, 'publicationId' => $as->id],
            'questions' => QuizPresenter::attemptQuestions($attempt, withKey: true),
            'answers' => QuizPresenter::answers($attempt->answers()->get(), withPoints: true),
            'answerIds' => $attempt->answers()->pluck('id', 'question_id'),
            'override' => ['extraMinutes' => $override->extra_minutes ?? 0, 'extraAttempts' => $override->extra_attempts ?? 0],
        ]);
    }

    public function score(Request $request, QuizAnswer $answer, ScoreEssay $score): RedirectResponse
    {
        $attempt = QuizAttempt::query()->findOrFail($answer->attempt_id);
        $this->authorize('grade', $attempt);
        $data = $request->validate(['points' => ['required', 'numeric', 'min:0']]);
        $score->handle($answer, (string) $data['points'], $request->user());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Score saved.')]);

        return back();
    }

    public function override(Request $request, AssignmentSection $assignmentSection, User $user): RedirectResponse
    {
        $this->authorize('grade', $assignmentSection);
        $data = $request->validate([
            'extra_minutes' => ['required', 'integer', 'min:0', 'max:600'],
            'extra_attempts' => ['required', 'integer', 'min:0', 'max:20'],
        ]);

        QuizOverride::query()->updateOrCreate(['assignment_section_id' => $assignmentSection->id, 'user_id' => $user->id], $data);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Extra time and attempts saved.')]);

        return back();
    }
}
