<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use Carbon\CarbonImmutable;

/**
 * GRD-3: send back with a new due date. Works from submitted, and from graded
 * ("reopen for revision").
 */
final class ReturnForRevision
{
    public function __construct(private SubmissionStateMachine $machine) {}

    public function handle(Submission $submission, User $actor, ?CarbonImmutable $newDueAt, ?string $reason = null): Submission
    {
        $transition = $submission->state === SubmissionState::Graded ? Transition::Reopen : Transition::ReturnForRevision;

        return $this->machine->apply(
            $submission,
            $transition,
            $actor,
            $reason,
            meta: array_filter(['new_due_at' => $newDueAt?->toIso8601String()]),
            alongside: function (Submission $locked) use ($newDueAt) {
                $locked->due_override_at = $newDueAt;
            },
        );
    }
}
