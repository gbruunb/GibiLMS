<?php

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Grading\Models\Grade;
use App\Modules\Grading\Models\GradeRevision;
use App\Modules\Quizzes\Actions\AutoSubmitExpiredAttempts;
use App\Modules\Quizzes\Models\QuizAnswer;
use App\Modules\Quizzes\Models\QuizAttempt;
use App\Modules\Quizzes\Models\QuizQuestion;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Models\Submission;
use Tests\Support\Classroom;

/**
 * A published quiz with one question of each type; returns [quiz, publication, questions by type].
 *
 * @return array{0: Assignment, 1: AssignmentSection, 2: array<string, QuizQuestion>}
 */
function quizWithQuestions(Classroom $class, array $settings = []): array
{
    test()->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/quizzes"), [
        'title' => 'Quiz 1', 'max_attempts' => 1, 'reveal_mode' => 'after_submit',
        'targets' => [['section_id' => $class->section->id, 'due_at' => now()->addDays(3)->toIso8601String()]],
        ...$settings,
    ])->assertRedirect();

    $quiz = $class->run(fn () => Assignment::query()->where('title', 'Quiz 1')->firstOrFail());
    $base = $class->url("quizzes/{$quiz->id}/questions");

    test()->post($base, ['type' => 'single_choice', 'prompt' => '2 + 2 = ?', 'points' => 2, 'options' => [['label' => '3'], ['label' => '4', 'is_correct' => true]]])->assertSessionHasNoErrors();
    test()->post($base, ['type' => 'multiple_choice', 'prompt' => 'Even numbers', 'points' => 2, 'options' => [['label' => '2', 'is_correct' => true], ['label' => '3'], ['label' => '4', 'is_correct' => true]]])->assertSessionHasNoErrors();
    test()->post($base, ['type' => 'true_false', 'prompt' => 'The sky is blue', 'points' => 1, 'options' => [['label' => 'True', 'is_correct' => true]]])->assertSessionHasNoErrors();
    test()->post($base, ['type' => 'short_text', 'prompt' => 'Capital of Thailand', 'points' => 1, 'accepted_answers' => ['Bangkok', 'กรุงเทพ']])->assertSessionHasNoErrors();
    test()->post($base, ['type' => 'essay', 'prompt' => 'Explain loops', 'points' => 4])->assertSessionHasNoErrors();

    return $class->run(fn () => [
        $quiz->fresh(),
        AssignmentSection::query()->where('assignment_id', $quiz->id)->firstOrFail(),
        QuizQuestion::query()->with('options')->where('assignment_id', $quiz->id)->get()->keyBy(fn ($q) => $q->type->value)->all(),
    ]);
}

function startAttempt(Classroom $class, AssignmentSection $as): QuizAttempt
{
    test()->actingAs($class->student)->post($class->url("publications/{$as->id}/quiz/start"))->assertRedirect();

    return $class->run(fn () => QuizAttempt::query()->latest('id')->firstOrFail());
}

function answer(Classroom $class, QuizAttempt $attempt, QuizQuestion $q, mixed $value)
{
    return test()->actingAs($class->student)->postJson($class->url("quiz-attempts/{$attempt->id}/answers"), ['question_id' => $q->id, 'answer' => $value]);
}

test('the quiz total is the sum of its questions and choices are validated (QUIZ-1)', function () {
    $class = Classroom::make();
    [$quiz] = quizWithQuestions($class);

    expect($quiz->max_points)->toBe('10.00');

    $this->post($class->url("quizzes/{$quiz->id}/questions"), ['type' => 'single_choice', 'prompt' => 'Bad', 'points' => 1, 'options' => [['label' => 'a', 'is_correct' => true], ['label' => 'b', 'is_correct' => true]]])
        ->assertSessionHasErrors('question');
});

test('a student takes the quiz, objective answers are graded, essays wait (QUIZ-4 to QUIZ-6)', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);

    $correct = fn (string $type) => $q[$type]->options->firstWhere('is_correct', true)->id;
    answer($class, $attempt, $q['single_choice'], $correct('single_choice'))->assertOk()->assertJsonStructure(['savedAt']);
    answer($class, $attempt, $q['multiple_choice'], $q['multiple_choice']->options->where('is_correct', true)->pluck('id')->all())->assertOk();
    answer($class, $attempt, $q['true_false'], $q['true_false']->options->firstWhere('is_correct', false)->id)->assertOk();
    answer($class, $attempt, $q['short_text'], '  กรุงเทพ ')->assertOk();
    answer($class, $attempt, $q['essay'], 'A loop repeats code.')->assertOk();

    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"))->assertRedirect();

    $class->run(function () use ($attempt, $q) {
        $attempt = $attempt->fresh();
        expect($attempt->auto_points)->toBe('5.00')
            ->and(QuizAnswer::query()->where('attempt_id', $attempt->id)->where('question_id', $q['essay']->id)->value('needs_review'))->toBeTrue()
            ->and($attempt->submission->state)->toBe(SubmissionState::Submitted)
            ->and(Grade::query()->where('submission_id', $attempt->submission_id)->value('draft_points'))->toBe('5.00');
    });
});

test('the answer key never reaches the browser before it is revealed (QUIZ-8)', function () {
    $class = Classroom::make();
    [, $as] = quizWithQuestions($class, ['reveal_mode' => 'manual']);
    $attempt = startAttempt($class, $as);

    $html = $this->actingAs($class->student)->get($class->url("quiz-attempts/{$attempt->id}"))->assertOk()->getContent();

    expect($html)->not->toContain('isCorrect')->not->toContain('acceptedAnswers')->not->toContain('Bangkok');

    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));
    $review = $this->get($class->url("quiz-attempts/{$attempt->id}/review"))->getContent();
    expect($review)->not->toContain('isCorrect')->not->toContain('acceptedAnswers')->not->toContain('Bangkok');
});

test('time runs out on the server and the scheduler submits the saved answers (QUIZ-3, QUIZ-5)', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class, ['time_limit_minutes' => 10]);
    $attempt = startAttempt($class, $as);
    answer($class, $attempt, $q['short_text'], 'Bangkok')->assertOk();

    $this->travel(11)->minutes();
    answer($class, $attempt, $q['essay'], 'too late')->assertJsonValidationErrors('answer');

    expect(app(AutoSubmitExpiredAttempts::class)->handle())->toBe(1);
    $class->run(fn () => expect($attempt->fresh()->submitted_at)->not->toBeNull()
        ->and($attempt->fresh()->auto_points)->toBe('1.00'));
});

test('answers arriving within the grace period are still saved', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class, ['time_limit_minutes' => 10]);
    $attempt = startAttempt($class, $as);

    $this->travel(10)->minutes();
    $this->travel(20)->seconds();
    answer($class, $attempt, $q['short_text'], 'Bangkok')->assertOk();
});

test('reopening the quiz continues the same attempt, and the attempt limit holds', function () {
    $class = Classroom::make();
    [, $as] = quizWithQuestions($class);
    $first = startAttempt($class, $as);

    expect(startAttempt($class, $as)->id)->toBe($first->id);

    $this->post($class->url("quiz-attempts/{$first->id}/submit"));
    $this->actingAs($class->student)->post($class->url("publications/{$as->id}/quiz/start"))->assertSessionHasErrors('attempt');
});

test('an instructor can give one student an extra attempt and more time (QUIZ-9)', function () {
    $class = Classroom::make();
    [, $as] = quizWithQuestions($class, ['time_limit_minutes' => 10]);
    $first = startAttempt($class, $as);
    $this->post($class->url("quiz-attempts/{$first->id}/submit"));

    $this->actingAs($class->instructor)->put($class->url("publications/{$as->id}/overrides/{$class->student->id}"), ['extra_minutes' => 15, 'extra_attempts' => 1])->assertRedirect();

    $second = startAttempt($class, $as);
    expect($second->number)->toBe(2)
        ->and((int) round($second->started_at->diffInMinutes($second->expires_at)))->toBe(25);
});

test('editing after someone started makes a new version, and regrade keeps old scores (QUIZ-10)', function () {
    $class = Classroom::make();
    [$quiz, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);
    answer($class, $attempt, $q['short_text'], 'Krung Thep');
    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));

    $this->actingAs($class->instructor)->put($class->url("quizzes/{$quiz->id}/questions/{$q['short_text']->id}"), [
        'type' => 'short_text', 'prompt' => 'Capital of Thailand', 'points' => 1, 'accepted_answers' => ['Bangkok', 'Krung Thep'],
    ])->assertSessionHas('inertia.flash_data.toast');

    $class->run(function () use ($q) {
        expect($q['short_text']->fresh()->superseded_at)->not->toBeNull()
            ->and(QuizQuestion::query()->where('question_key', $q['short_text']->question_key)->whereNull('superseded_at')->value('version'))->toBe(2);
    });

    $this->post($class->url("quizzes/{$quiz->id}/regrade"))->assertRedirect();

    $class->run(function () use ($attempt) {
        expect($attempt->fresh()->auto_points)->toBe('1.00')
            ->and(GradeRevision::query()->where('reason', 'regrade')->exists())->toBeTrue();
    });
});

test('essays are scored on the grading page and update the draft', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);
    answer($class, $attempt, $q['essay'], 'A loop repeats.');
    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));
    $answerId = $class->run(fn () => QuizAnswer::query()->where('attempt_id', $attempt->id)->where('question_id', $q['essay']->id)->value('id'));

    $this->actingAs($class->instructor)->get($class->url("quiz-attempts/{$attempt->id}/grade"))->assertOk();
    $this->put($class->url("quiz-answers/{$answerId}"), ['points' => 3])->assertRedirect();

    expect($class->run(fn () => Grade::query()->where('submission_id', Submission::query()->where('user_id', $class->student->id)->where('assignment_section_id', $as->id)->value('id'))->value('draft_points')))->toBe('3.00');
});

test('students cannot answer another student\'s attempt', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);

    $this->actingAs($class->ta)->postJson($class->url("quiz-attempts/{$attempt->id}/answers"), ['question_id' => $q['essay']->id, 'answer' => 'x'])->assertNotFound();
});

/** The current questions as the builder sends them back, with the change applied. */
function editQuestion(Classroom $class, Assignment $quiz, QuizQuestion $question, array $change = []): void
{
    test()->actingAs($class->instructor)->put($class->url("quizzes/{$quiz->id}/questions/{$question->id}"), [
        'type' => $question->type->value, 'prompt' => $question->prompt, 'points' => $question->points,
        'options' => $question->options->sortBy('position')->map(fn ($o) => ['id' => $o->id, 'label' => $o->label, 'is_correct' => $o->is_correct])->values()->all(),
        ...$change,
    ])->assertSessionHasNoErrors();
}

function draftOf(Classroom $class, QuizAttempt $attempt): ?string
{
    return $class->run(fn () => Grade::query()->where('submission_id', $attempt->submission_id)->value('draft_points'));
}

test('a regrade still recognises choices after the question was edited', function () {
    $class = Classroom::make();
    [$quiz, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);
    $right = fn (string $type) => $q[$type]->options->where('is_correct', true)->pluck('id')->values();
    answer($class, $attempt, $q['single_choice'], $right('single_choice')[0])->assertOk();
    answer($class, $attempt, $q['multiple_choice'], $right('multiple_choice')->all())->assertOk();
    answer($class, $attempt, $q['true_false'], $right('true_false')[0])->assertOk();
    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));
    expect(draftOf($class, $attempt))->toBe('5.00');

    // Reworded choice, reordered choices, and a new prompt.
    $single = $q['single_choice']->options->sortBy('position')->map(fn ($o) => ['id' => $o->id, 'label' => $o->label === '4' ? 'four' : $o->label, 'is_correct' => $o->is_correct])->values()->all();
    editQuestion($class, $quiz, $q['single_choice'], ['options' => $single]);
    editQuestion($class, $quiz, $q['multiple_choice'], ['options' => array_reverse($q['multiple_choice']->options->sortBy('position')->map(fn ($o) => ['label' => $o->label, 'is_correct' => $o->is_correct])->values()->all())]);
    editQuestion($class, $quiz, $q['true_false'], ['prompt' => 'Is the sky blue?']);
    $this->post($class->url("quizzes/{$quiz->id}/regrade"))->assertRedirect();

    expect(draftOf($class, $attempt))->toBe('5.00');
});

test('a regrade follows a corrected key', function () {
    $class = Classroom::make();
    [$quiz, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);
    answer($class, $attempt, $q['single_choice'], $q['single_choice']->options->firstWhere('label', '3')->id)->assertOk();
    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));
    expect(draftOf($class, $attempt))->toBe('0.00');

    editQuestion($class, $quiz, $q['single_choice'], ['options' => $q['single_choice']->options->map(fn ($o) => ['id' => $o->id, 'label' => $o->label, 'is_correct' => $o->label === '3'])->values()->all()]);
    $this->post($class->url("quizzes/{$quiz->id}/regrade"));

    expect(draftOf($class, $attempt))->toBe('2.00');
});

test('an attempt can be submitted after the quiz total went down', function () {
    $class = Classroom::make();
    [$quiz, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);
    answer($class, $attempt, $q['single_choice'], $q['single_choice']->options->firstWhere('is_correct', true)->id)->assertOk();
    answer($class, $attempt, $q['short_text'], 'Bangkok')->assertOk();

    foreach (['multiple_choice', 'true_false', 'essay', 'short_text'] as $type) {
        $this->actingAs($class->instructor)->delete($class->url("quizzes/{$quiz->id}/questions/{$q[$type]->id}"))->assertRedirect();
    }
    editQuestion($class, $quiz, $q['single_choice'], ['points' => 1]);

    $this->actingAs($class->student)->post($class->url("quiz-attempts/{$attempt->id}/submit"))->assertRedirect(route('quiz-attempts.review', ['institution' => $class->institution->slug, 'attempt' => $attempt->id]));
    expect(draftOf($class, $attempt))->toBe('1.00');
});

test('one attempt that cannot be submitted does not hold back the others', function () {
    $class = Classroom::make();
    [, $as] = quizWithQuestions($class, ['time_limit_minutes' => 10]);
    $bad = startAttempt($class, $as);
    $other = User::factory()->create();
    Classroom::member($class->institution, $other);
    Classroom::enroll($class->section, $other, EnrollmentRole::Student);
    $this->actingAs($other)->post($class->url("publications/{$as->id}/quiz/start"));
    $good = $class->run(fn () => QuizAttempt::query()->latest('id')->firstOrFail());
    // Withdrawn from marking in between: this one can no longer be handed in.
    $class->run(fn () => Submission::query()->whereKey($bad->submission_id)->update(['state' => SubmissionState::Graded->value]));

    $this->travel(20)->minutes();
    app(AutoSubmitExpiredAttempts::class)->handle();

    expect($class->run(fn () => $good->fresh()->submitted_at))->not->toBeNull();
});

test('nobody sees the key while they can still answer', function (string $mode) {
    $class = Classroom::make();
    [$quiz, $as] = quizWithQuestions($class, ['reveal_mode' => $mode]);
    $attempt = startAttempt($class, $as);
    $this->actingAs($class->instructor)->post($class->url("quizzes/{$quiz->id}/reveal"));
    $class->run(fn () => $as->update(['due_at' => now()->subMinute()]));

    $this->actingAs($class->student)->get($class->url("quiz-attempts/{$attempt->id}/review"))
        ->assertRedirect(route('quiz-attempts.show', ['institution' => $class->institution->slug, 'attempt' => $attempt->id]));
})->with(['manual', 'after_close', 'after_submit']);

test('after closing: a due date alone does not reveal the key, closing or the instructor does', function () {
    $class = Classroom::make();
    [$quiz, $as] = quizWithQuestions($class, ['reveal_mode' => 'after_close']);
    $attempt = startAttempt($class, $as);
    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));
    $class->run(fn () => $as->update(['due_at' => now()->subMinute()]));
    $revealed = fn (bool $is) => $this->actingAs($class->student)->get($class->url("quiz-attempts/{$attempt->id}/review"))->assertInertia(fn ($page) => $page->where('revealed', $is));

    $revealed(false);
    $class->run(fn () => $as->update(['closes_at' => now()->subSecond()]));
    $revealed(true);
    $class->run(fn () => $as->update(['closes_at' => null]));
    $this->actingAs($class->instructor)->post($class->url("quizzes/{$quiz->id}/reveal"));
    $revealed(true);
});

test('written essays nobody marked are not released as zero; blank ones are', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class);
    $attempt = startAttempt($class, $as);
    answer($class, $attempt, $q['essay'], 'A loop repeats.');
    $this->post($class->url("quiz-attempts/{$attempt->id}/submit"));
    $release = fn () => $this->actingAs($class->instructor)->post($class->url("publications/{$as->id}/release"), ['submission_ids' => [$attempt->submission_id]]);
    $released = fn () => $class->run(fn () => Grade::query()->where('submission_id', $attempt->submission_id)->value('released_points'));

    $release();
    expect($released())->toBeNull();

    $answerId = $class->run(fn () => QuizAnswer::query()->where('attempt_id', $attempt->id)->where('question_id', $q['essay']->id)->value('id'));
    $this->put($class->url("quiz-answers/{$answerId}"), ['points' => 3]);
    $release();
    expect($released())->toBe('3.00');
});

test('a quiz someone has started cannot go back to draft', function () {
    $class = Classroom::make();
    [, $as] = quizWithQuestions($class);
    startAttempt($class, $as);

    expect($class->run(fn () => $as->fresh()->hasStudentWork()))->toBeTrue();
    $this->actingAs($class->instructor)->post($class->url("publications/{$as->id}/revert"));
    expect($class->run(fn () => $as->fresh()->status->value))->toBe('published');
});

test('a quiz without questions does not use up an attempt', function () {
    $class = Classroom::make();
    [$quiz, $as, $q] = quizWithQuestions($class);
    foreach ($q as $question) {
        $this->actingAs($class->instructor)->delete($class->url("quizzes/{$quiz->id}/questions/{$question->id}"));
    }

    $this->actingAs($class->student)->get($class->url("publications/{$as->id}/quiz"))->assertInertia(fn ($page) => $page->where('quiz.hasQuestions', false));
    $this->post($class->url("publications/{$as->id}/quiz/start"))->assertSessionHasErrors('attempt');
    expect($class->run(fn () => QuizAttempt::query()->count()))->toBe(0);
});

test('marking an essay of an older attempt keeps the latest attempt\'s score', function () {
    $class = Classroom::make();
    [, $as, $q] = quizWithQuestions($class, ['max_attempts' => 2]);
    $first = startAttempt($class, $as);
    answer($class, $first, $q['essay'], 'Old text');
    $this->post($class->url("quiz-attempts/{$first->id}/submit"));
    $second = startAttempt($class, $as);
    answer($class, $second, $q['short_text'], 'Bangkok');
    $this->post($class->url("quiz-attempts/{$second->id}/submit"));

    $answerId = $class->run(fn () => QuizAnswer::query()->where('attempt_id', $first->id)->where('question_id', $q['essay']->id)->value('id'));
    $this->actingAs($class->instructor)->put($class->url("quiz-answers/{$answerId}"), ['points' => 4])->assertRedirect();

    expect(draftOf($class, $second))->toBe('1.00');
});
