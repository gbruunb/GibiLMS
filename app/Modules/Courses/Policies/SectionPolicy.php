<?php

namespace App\Modules\Courses\Policies;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Auth\Access\Response;

final class SectionPolicy
{
    public function __construct(private SectionRoles $roles) {}

    public function view(User $user, Section $section): Response
    {
        return $this->roles->role($user, $section->id) !== null
            || $section->course->owner_id === $user->id
            || $this->roles->isInstitutionAdmin($user)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    /** Roster, join code, invitations and CSV import (spec: instructors and admins). */
    public function manageMembers(User $user, Section $section): Response
    {
        if ($this->roles->role($user, $section->id) === EnrollmentRole::Instructor
            || $section->course->owner_id === $user->id
            || $this->roles->isInstitutionAdmin($user)) {
            return Response::allow();
        }

        return $this->view($user, $section)->allowed() ? Response::deny() : Response::denyAsNotFound();
    }

    public function viewRoster(User $user, Section $section): Response
    {
        if ($this->roles->isStaff($user, $section->id) || $this->manageMembers($user, $section)->allowed()) {
            return Response::allow();
        }

        return $this->view($user, $section)->allowed() ? Response::deny() : Response::denyAsNotFound();
    }
}
