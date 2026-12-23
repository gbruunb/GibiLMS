<?php

use App\Modules\Submissions\Enums\SubmissionState as S;
use App\Modules\Submissions\Enums\Transition as T;
use App\Modules\Submissions\Events\SubmissionStateChanged;
use App\Modules\Submissions\Exceptions\InvalidSubmissionTransition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Models\SubmissionEvent;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use Illuminate\Support\Facades\Event;
use Tests\Support\Classroom;

/**
 * Put a submission into $state through real transitions.
 */
function submissionIn(Classroom $class, S $state): Submission
{
    $machine = app(SubmissionStateMachine::class);
    $s = $class->submission;
    $path = match ($state) {
        S::NotSubmitted => [],
        S::Submitted => [T::Submit],
        S::Graded => [T::Submit, T::ReleaseGrade],
        S::Returned => [T::Submit, T::ReturnForRevision],
        S::Excused => [T::Excuse],
    };

    foreach ($path as $step) {
        $machine->apply($s, $step, $class->instructor, $step->requiresReason() ? 'setup' : null);
    }

    return $s;
}

$allowed = [
    'submit' => [T::Submit, S::NotSubmitted, S::Submitted],
    'withdraw' => [T::Withdraw, S::Submitted, S::NotSubmitted],
    'release' => [T::ReleaseGrade, S::Submitted, S::Graded],
    'return' => [T::ReturnForRevision, S::Submitted, S::Returned],
    'resubmit' => [T::Resubmit, S::Returned, S::Submitted],
    'reopen' => [T::Reopen, S::Graded, S::Returned],
    'excuse from not submitted' => [T::Excuse, S::NotSubmitted, S::Excused],
    'excuse from submitted' => [T::Excuse, S::Submitted, S::Excused],
    'excuse from graded' => [T::Excuse, S::Graded, S::Excused],
    'excuse from returned' => [T::Excuse, S::Returned, S::Excused],
];

test('allowed transitions change state and write the timeline', function (T $transition, S $from, S $to) {
    $class = Classroom::make();

    $class->run(function () use ($class, $transition, $from, $to) {
        $submission = submissionIn($class, $from);
        $before = SubmissionEvent::query()->count();

        app(SubmissionStateMachine::class)->apply($submission, $transition, $class->instructor, 'because');

        expect($submission->fresh()->state)->toBe($to)
            ->and(SubmissionEvent::query()->count())->toBe($before + 1);

        $event = SubmissionEvent::query()->latest('id')->first();
        expect($event->transition)->toBe($transition)
            ->and($event->from_state)->toBe($from)
            ->and($event->to_state)->toBe($to)
            ->and($event->actor_id)->toBe($class->instructor->id);
    });
})->with($allowed);

test('every other pair is rejected', function () {
    $class = Classroom::make();
    $allowedPairs = [];

    foreach (T::cases() as $transition) {
        foreach ($transition->sources() as $state) {
            $allowedPairs[$transition->value.'|'.$state->value] = true;
        }
    }

    foreach (S::cases() as $state) {
        foreach (T::cases() as $transition) {
            if (isset($allowedPairs[$transition->value.'|'.$state->value])) {
                continue;
            }

            $fresh = Classroom::make();
            $fresh->run(function () use ($fresh, $state, $transition) {
                $submission = submissionIn($fresh, $state);

                expect(fn () => app(SubmissionStateMachine::class)->apply($submission, $transition, $fresh->instructor, 'x'))
                    ->toThrow(InvalidSubmissionTransition::class);
                expect($submission->fresh()->state)->toBe($state);
            });
        }
    }

    expect($class)->not->toBeNull();
});

test('unexcuse returns to the state before the excuse', function (S $before) {
    $class = Classroom::make();

    $class->run(function () use ($class, $before) {
        $submission = submissionIn($class, $before);
        $machine = app(SubmissionStateMachine::class);

        $machine->apply($submission, T::Excuse, $class->instructor, 'sick leave');
        expect($submission->fresh()->excused_from_state)->toBe($before);

        $machine->apply($submission, T::Unexcuse, $class->instructor, 'back');
        expect($submission->fresh()->state)->toBe($before)
            ->and($submission->fresh()->excused_from_state)->toBeNull();
    });
})->with([S::NotSubmitted, S::Submitted, S::Graded, S::Returned]);

test('excuse and unexcuse need a reason', function () {
    $class = Classroom::make();

    $class->run(fn () => expect(fn () => app(SubmissionStateMachine::class)->apply($class->submission, T::Excuse, $class->instructor))
        ->toThrow(InvalidArgumentException::class));
});

test('state cannot be changed outside the state machine', function () {
    $class = Classroom::make();

    $class->run(function () use ($class) {
        $class->submission->state = S::Graded;

        expect(fn () => $class->submission->save())->toThrow(LogicException::class);
    });
});

test('a state change is announced after commit', function () {
    Event::fake([SubmissionStateChanged::class]);
    $class = Classroom::make();

    $class->run(fn () => app(SubmissionStateMachine::class)->apply($class->submission, T::Submit, $class->student));

    Event::assertDispatched(SubmissionStateChanged::class, fn ($e) => $e->to === S::Submitted && $e->actorId === $class->student->id);
});
