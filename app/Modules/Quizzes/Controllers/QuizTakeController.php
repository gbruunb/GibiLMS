<?php

namespace App\Modules\Quizzes\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Comment;
use App\Modules\Quizzes\Actions\SaveAnswer;
use App\Modules\Quizzes\Actions\StartAttempt;
use App\Modules\Quizzes\Actions\SubmitAttempt;
use App\Modules\Quizzes\Data\QuizPresenter;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizOverride;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Quizzes\Models\QuizSettings;
use App\Modules\Submissions\Models\Submission;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Taking a quiz: time left, unanswered questions and save status (spec screen table).
 */
final class QuizTakeController extends Controller
{
    public function overview(Request $request, AssignmentSection $assignmentSection): Response
    {
        $this->authorize('view', $assignmentSection);
        $as = $assignmentSection;
        $settings = QuizSettings::query()->where('assignment_id', $as->assignment_id)->firstOrFail();
        $submission = Submission::query()->with('grade')->where('assignment_section_id', $as->id)->where('user_id', $request->user()->id)->first();
        $attempts = $submission ? QuizAttempt::query()->where('submission_id', $submission->id)->orderBy('number')->get() : collect();
        $override = QuizOverride::query()->where('assignment_section_id', $as->id)->where('user_id', $request->user()->id)->first();

        // Expired attempts are handed in as soon as the student comes back (QUIZ-5).
        $open = $attempts->first(fn (QuizAttempt $a) => $a->isOpen());
        if ($open !== null && ! $open->acceptsAnswersAt(CarbonImmutable::now())) {
            app(SubmitAttempt::class)->handle($open, null);
            $open = null;
            $attempts = $attempts->map->fresh();
        }

        return Inertia::render('quizzes/overview', [
            'quiz' => [
                'title' => $as->assignment->title,
                'instructions' => $as->assignment->instructions,
                'maxPoints' => $as->assignment->max_points,
                'course' => $as->section->course->code.' '.$as->section->course->title,
                'sectionId' => $as->section_id,
                'hasQuestions' => QuizQuestion::query()->where('assignment_id', $as->assignment_id)->whereNull('superseded_at')->exists(),
            ],
            'publication' => ['id' => $as->id, 'dueAt' => $as->due_at?->toIso8601String(), 'closesAt' => $as->closesAtFor($request->user())?->toIso8601String(), 'closed' => $as->isClosedFor($request->user())],
            'settings' => [
                'timeLimitMinutes' => $settings->time_limit_minutes !== null ? $settings->time_limit_minutes + ($override->extra_minutes ?? 0) : null,
                'attemptsAllowed' => $settings->max_attempts + ($override->extra_attempts ?? 0),
            ],
            'state' => $submission?->state->value ?? 'not_submitted',
            'grade' => $submission?->grade?->released_at ? $submission->grade->released_points : null,
            // The student can talk privately with the staff before, during or after a quiz.
            'privateComments' => $submission ? $submission->comments()->with('author')->get()->map(fn (Comment $c) => [
                'id' => $c->id,
                'author' => $c->author->name ?? __('Deleted user'),
                'body' => $c->body,
                'at' => $c->created_at->toIso8601String(),
                'visibility' => 'private',
            ])->values() : [],
            'attempts' => $attempts->filter()->map(fn (QuizAttempt $a) => [
                'id' => $a->id,
                'number' => $a->number,
                'startedAt' => $a->started_at->toIso8601String(),
                'submittedAt' => $a->submitted_at?->toIso8601String(),
            ])->values(),
            'openAttemptId' => $open?->id,
        ]);
    }

    public function start(Request $request, AssignmentSection $assignmentSection, StartAttempt $start): RedirectResponse
    {
        $this->authorize('submit', $assignmentSection);
        $attempt = $start->handle($assignmentSection, $request->user());

        return redirect()->route('quiz-attempts.show', ['attempt' => $attempt->id]);
    }

    public function show(QuizAttempt $attempt): Response|RedirectResponse
    {
        $this->authorize('answer', $attempt);

        if (! $attempt->isOpen()) {
            return redirect()->route('quiz-attempts.review', ['attempt' => $attempt->id]);
        }

        if (! $attempt->acceptsAnswersAt(CarbonImmutable::now())) {
            app(SubmitAttempt::class)->handle($attempt, null);

            return redirect()->route('quiz-attempts.review', ['attempt' => $attempt->id]);
        }

        $as = $attempt->submission->assignmentSection;

        return Inertia::render('quizzes/take', [
            'attempt' => [
                'id' => $attempt->id,
                'number' => $attempt->number,
                'expiresAt' => $attempt->expires_at?->toIso8601String(),
                // Lets the browser correct for a wrong clock; the server still decides (QUIZ-3).
                'serverNow' => CarbonImmutable::now()->toIso8601String(),
            ],
            'quiz' => ['title' => $as->assignment->title, 'course' => $as->section->course->code.' '.$as->section->course->title, 'publicationId' => $as->id],
            'questions' => QuizPresenter::attemptQuestions($attempt, withKey: false),
            'answers' => QuizPresenter::answers($attempt->answers()->get(), withPoints: false),
        ]);
    }

    public function answer(Request $request, QuizAttempt $attempt, SaveAnswer $save): JsonResponse
    {
        $this->authorize('answer', $attempt);
        $data = $request->validate([
            'question_id' => ['required', 'integer'],
            'answer' => ['nullable'],
        ]);

        $answer = $save->handle($attempt, (int) $data['question_id'], $data['answer'] ?? null);

        return response()->json(['questionId' => $answer->question_id, 'savedAt' => $answer->saved_at->toIso8601String()]);
    }

    public function submit(Request $request, QuizAttempt $attempt, SubmitAttempt $submit): RedirectResponse
    {
        $this->authorize('answer', $attempt);
        $submit->handle($attempt, $request->user());
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Quiz submitted.')]);

        return redirect()->route('quiz-attempts.review', ['attempt' => $attempt->id]);
    }

    public function review(Request $request, QuizAttempt $attempt): Response|RedirectResponse
    {
        $this->authorize('view', $attempt);

        // Nothing to review before it is handed in.
        if ($attempt->isOpen() && $attempt->submission->user_id === $request->user()->id) {
            return redirect()->route('quiz-attempts.show', ['attempt' => $attempt->id]);
        }

        $submission = $attempt->submission;
        $as = $submission->assignmentSection;
        $settings = QuizSettings::query()->where('assignment_id', $as->assignment_id)->firstOrFail();
        $revealed = QuizPresenter::isRevealed($settings, $as, $attempt);
        $released = $submission->grade()->whereNotNull('released_at')->exists();

        return Inertia::render('quizzes/review', [
            'attempt' => ['id' => $attempt->id, 'number' => $attempt->number, 'submittedAt' => $attempt->submitted_at?->toIso8601String()],
            'quiz' => ['title' => $as->assignment->title, 'maxPoints' => $as->assignment->max_points, 'publicationId' => $as->id],
            'revealed' => $revealed,
            'released' => $released,
            'questions' => QuizPresenter::attemptQuestions($attempt, withKey: $revealed),
            // GRD-2: points only once released.
            'answers' => QuizPresenter::answers($attempt->answers()->get(), withPoints: $released),
            'total' => $released ? $submission->grade?->released_points : null,
        ]);
    }
}
