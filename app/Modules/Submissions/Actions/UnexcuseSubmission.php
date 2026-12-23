<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Exceptions\UnexcuseRequiresDecision;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use Carbon\CarbonImmutable;

/**
 * Back to the state before the excuse. If that means "not submitted" past the
 * due date, the instructor picks a new personal due date or confirms missing.
 */
final class UnexcuseSubmission
{
    public function __construct(private SubmissionStateMachine $machine) {}

    public function handle(
        Submission $submission,
        User $actor,
        string $reason,
        ?CarbonImmutable $newDueAt = null,
        bool $confirmMissing = false,
    ): Submission {
        $returnsTo = $submission->excused_from_state;
        $due = $submission->effectiveDueAt();
        $overdue = $returnsTo === SubmissionState::NotSubmitted && $due !== null && $due->isPast();

        if ($overdue && $newDueAt === null && ! $confirmMissing) {
            throw new UnexcuseRequiresDecision;
        }

        return $this->machine->apply(
            $submission,
            Transition::Unexcuse,
            $actor,
            $reason,
            meta: array_filter(['new_due_at' => $newDueAt?->toIso8601String(), 'confirmed_missing' => $confirmMissing ?: null]),
            alongside: function (Submission $locked) use ($newDueAt) {
                if ($newDueAt !== null) {
                    $locked->due_override_at = $newDueAt;
                }
            },
        );
    }
}
