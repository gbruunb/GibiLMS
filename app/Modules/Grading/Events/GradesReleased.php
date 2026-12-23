<?php

namespace App\Modules\Grading\Events;

use App\Modules\Assignments\Models\AssignmentSection;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

final class GradesReleased implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    /**
     * @param  list<int>  $userIds
     */
    public function __construct(public readonly AssignmentSection $assignmentSection, public readonly array $userIds) {}
}
