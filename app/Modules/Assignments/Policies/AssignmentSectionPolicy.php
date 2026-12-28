<?php

namespace App\Modules\Assignments\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Enums\TaPermission;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Auth\Access\Response;

final class AssignmentSectionPolicy
{
    public function __construct(private SectionRoles $roles) {}

    public function view(User $user, AssignmentSection $as): Response
    {
        $role = $this->roles->role($user, $as->section_id);

        if ($role?->isStaff() || $this->roles->managesCourse($user, $as->assignment->course)) {
            return Response::allow();
        }

        return $role === EnrollmentRole::Student && $as->isVisibleToStudents()
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function submit(User $user, AssignmentSection $as): Response
    {
        if ($this->roles->role($user, $as->section_id) !== EnrollmentRole::Student || ! $as->isVisibleToStudents()) {
            return Response::denyAsNotFound();
        }

        return $as->isClosedFor($user)
            ? Response::deny(__('This assignment is closed. Ask your instructor if you need more time.'))
            : Response::allow();
    }

    /** A student can talk privately with the staff any time, closed or not, submitted or not. */
    public function commentPrivately(User $user, AssignmentSection $as): Response
    {
        return $this->roles->role($user, $as->section_id) === EnrollmentRole::Student && $as->isVisibleToStudents()
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function grade(User $user, AssignmentSection $as): Response
    {
        if ($this->roles->isStaff($user, $as->section_id)) {
            return Response::allow();
        }

        return $this->roles->role($user, $as->section_id) !== null ? Response::deny() : Response::denyAsNotFound();
    }

    public function release(User $user, AssignmentSection $as): Response
    {
        return $this->roles->grants($user, $as->section_id, TaPermission::ReleaseGrades)
            ? Response::allow()
            : Response::deny(__('Only the instructor, or a TA they allow, can release grades.'));
    }

    public function excuse(User $user, AssignmentSection $as): Response
    {
        return $this->roles->grants($user, $as->section_id, TaPermission::Excuse)
            ? Response::allow()
            : Response::deny(__('Only the instructor, or a TA they allow, can excuse work.'));
    }
}
