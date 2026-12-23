<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Support\SubmissionStateMachine;

/**
 * Called by Grading when grades are released. Graded work stays graded.
 */
final class MarkSubmissionGraded
{
    public function __construct(private SubmissionStateMachine $machine) {}

    public function handle(Submission $submission, User $actor): Submission
    {
        if ($submission->state === SubmissionState::Graded) {
            return $submission;
        }

        return $this->machine->apply($submission, Transition::ReleaseGrade, $actor);
    }
}
