<?php

namespace App\Modules\Courses\Policies;

use App\Models\User;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Auth\Access\Response;

final class CoursePolicy
{
    public function __construct(private SectionRoles $roles) {}

    public function view(User $user, Course $course): Response
    {
        return $this->roles->isEnrolledInCourse($user, $course) || $this->roles->isInstitutionAdmin($user)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function create(User $user): bool
    {
        return $this->roles->canCreateCourses($user);
    }

    /** Edit shared content: modules, assignments, rubrics, categories. */
    public function manage(User $user, Course $course): Response
    {
        if ($this->roles->managesCourse($user, $course)) {
            return Response::allow();
        }

        return $this->roles->isEnrolledInCourse($user, $course) ? Response::deny() : Response::denyAsNotFound();
    }

    /** Gradebook of the whole course. */
    public function grade(User $user, Course $course): Response
    {
        if ($this->roles->isCourseStaff($user, $course)) {
            return Response::allow();
        }

        return $this->roles->isEnrolledInCourse($user, $course) ? Response::deny() : Response::denyAsNotFound();
    }

    /** Archive, bring back or delete the whole course: its owner or an institution admin. */
    public function archive(User $user, Course $course): Response
    {
        if ($course->owner_id === $user->id || $this->roles->isInstitutionAdmin($user)) {
            return Response::allow();
        }

        // Members are told no; people outside the course do not learn it exists (D3).
        return $this->roles->isEnrolledInCourse($user, $course) ? Response::deny() : Response::denyAsNotFound();
    }

    /** Anyone who manages the course (owner, its instructors, institution admin). */
    public function createSection(User $user, Course $course): bool
    {
        return $this->roles->managesCourse($user, $course);
    }
}
