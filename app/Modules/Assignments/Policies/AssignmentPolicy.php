<?php

namespace App\Modules\Assignments\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;

final class AssignmentPolicy
{
    public function manage(User $user, Assignment $assignment): Response
    {
        return Gate::forUser($user)->inspect('manage', $assignment->course);
    }
}
