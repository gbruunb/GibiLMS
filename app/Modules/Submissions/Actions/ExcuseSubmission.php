<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Support\SubmissionStateMachine;

/**
 * From any state, with a reason. Work and grades are kept (backend-design section 7).
 */
final class ExcuseSubmission
{
    public function __construct(private SubmissionStateMachine $machine) {}

    public function handle(Submission $submission, User $actor, string $reason): Submission
    {
        return $this->machine->apply($submission, Transition::Excuse, $actor, $reason);
    }
}
