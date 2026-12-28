<?php

use App\Modules\Submissions\Enums\SubmissionState as S;
use App\Modules\Submissions\Enums\Transition as T;

/*
 * The transition table of docs/backend-design.md section 7, checked without a
 * database. Locking, the timeline and events are covered in
 * tests/Feature/Submissions/StateMachineTest.php.
 */

/** Every allowed move: transition => [from states, to state]. */
const SUBMISSION_TRANSITIONS = [
    'submit' => [['not_submitted'], 'submitted'],
    'withdraw' => [['submitted'], 'not_submitted'],
    'release_grade' => [['submitted'], 'graded'],
    'return_for_revision' => [['submitted'], 'returned'],
    'resubmit' => [['returned'], 'submitted'],
    'reopen' => [['graded'], 'returned'],
    'excuse' => [['not_submitted', 'submitted', 'graded', 'returned'], 'excused'],
    'unexcuse' => [['excused'], null],
];

test('every transition allows exactly its source states', function (T $transition) {
    [$sources] = SUBMISSION_TRANSITIONS[$transition->value];

    foreach (S::cases() as $state) {
        expect($transition->allowsFrom($state))
            ->toBe(in_array($state->value, $sources, true), "{$transition->value} from {$state->value}");
    }
})->with(T::cases());

test('every transition leads to its target state', function (T $transition) {
    [, $to] = SUBMISSION_TRANSITIONS[$transition->value];

    expect($transition->to()?->value)->toBe($to);
})->with(T::cases());

test('the table covers every transition', function () {
    expect(array_keys(SUBMISSION_TRANSITIONS))->toEqualCanonicalizing(array_map(fn (T $t) => $t->value, T::cases()));
});

test('only excusing and lifting an excuse need a reason', function () {
    $needReason = array_values(array_filter(T::cases(), fn (T $t) => $t->requiresReason()));

    expect($needReason)->toBe([T::Excuse, T::Unexcuse]);
});

test('excused work cannot be excused again, and nothing but unexcuse leaves it', function () {
    $leaving = array_values(array_filter(T::cases(), fn (T $t) => $t->allowsFrom(S::Excused)));

    expect($leaving)->toBe([T::Unexcuse]);
});

test('graded work only moves by reopening or excusing, never straight back to not submitted', function () {
    $fromGraded = array_values(array_filter(T::cases(), fn (T $t) => $t->allowsFrom(S::Graded)));

    expect($fromGraded)->toBe([T::Reopen, T::Excuse])
        ->and(collect($fromGraded)->map(fn (T $t) => $t->to())->all())->not->toContain(S::NotSubmitted);
});
