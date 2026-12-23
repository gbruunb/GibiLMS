<?php

namespace App\Modules\Assignments\Events;

use App\Modules\Assignments\Models\AssignmentSection;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

final class AssignmentPublished implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(public readonly AssignmentSection $assignmentSection) {}
}
