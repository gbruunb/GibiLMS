<?php

namespace App\Modules\Submissions\Policies;

use App\Models\User;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Submissions\Models\Submission;
use Illuminate\Auth\Access\Response;

/**
 * Students see only their own work; another student's work is a 404 so its
 * existence is not revealed (backend-design section 5, NFR).
 */
final class SubmissionPolicy
{
    public function __construct(private SectionRoles $roles) {}

    public function view(User $user, Submission $submission): Response
    {
        return $submission->user_id === $user->id || $this->roles->isStaff($user, $submission->assignmentSection->section_id)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function withdraw(User $user, Submission $submission): Response
    {
        return $submission->user_id === $user->id ? Response::allow() : Response::denyAsNotFound();
    }

    public function grade(User $user, Submission $submission): Response
    {
        if ($this->roles->isStaff($user, $submission->assignmentSection->section_id)) {
            return Response::allow();
        }

        return $submission->user_id === $user->id ? Response::deny() : Response::denyAsNotFound();
    }
}
