<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use Illuminate\Validation\ValidationException;

/**
 * SUB-5: only before the due date; afterwards the instructor returns it.
 * The submitted version and receipt stay in the timeline.
 */
final class WithdrawSubmission
{
    public function __construct(private SubmissionStateMachine $machine) {}

    public function handle(Submission $submission, User $student): Submission
    {
        $due = $submission->effectiveDueAt();

        if ($due !== null && $due->isPast()) {
            throw ValidationException::withMessages(['withdraw' => __('The due date has passed, so you can no longer withdraw. Ask your instructor to return it.')]);
        }

        return $this->machine->apply($submission, Transition::Withdraw, $student);
    }
}
