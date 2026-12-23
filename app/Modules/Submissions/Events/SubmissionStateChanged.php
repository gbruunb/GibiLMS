<?php

namespace App\Modules\Submissions\Events;

use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Models\Submission;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * Fired after commit for every state change. Notifications listens to send
 * the right message for each transition (submitted, returned, excused...).
 */
final class SubmissionStateChanged implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(
        public readonly Submission $submission,
        public readonly Transition $transition,
        public readonly SubmissionState $from,
        public readonly SubmissionState $to,
        public readonly ?int $actorId,
    ) {}
}
