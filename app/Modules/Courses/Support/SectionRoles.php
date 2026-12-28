<?php

namespace App\Modules\Courses\Support;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Enums\TaPermission;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Institutions\Enums\InstitutionRole;
use App\Modules\Institutions\Models\InstitutionMember;

/**
 * Answers "what is this user in this section/course?" for policies, cached per
 * request (registered as scoped). Roles live on the section, so the same
 * person can be a TA in one course and a student in another (spec).
 */
final class SectionRoles
{
    /** @var array<string, Enrollment|null> */
    private array $enrollments = [];

    /** @var array<int, bool> */
    private array $admins = [];

    public function enrollment(User $user, int $sectionId): ?Enrollment
    {
        $key = "{$user->id}:{$sectionId}";

        if (! array_key_exists($key, $this->enrollments)) {
            $this->enrollments[$key] = Enrollment::query()
                ->where('user_id', $user->id)
                ->where('section_id', $sectionId)
                ->where('status', 'active')
                ->first();
        }

        return $this->enrollments[$key];
    }

    public function role(User $user, int $sectionId): ?EnrollmentRole
    {
        return $this->enrollment($user, $sectionId)?->role;
    }

    public function isStaff(User $user, int $sectionId): bool
    {
        return $this->role($user, $sectionId)?->isStaff() ?? false;
    }

    public function grants(User $user, int $sectionId, TaPermission $permission): bool
    {
        return $this->enrollment($user, $sectionId)?->grants($permission) ?? false;
    }

    public function isEnrolledInCourse(User $user, Course $course): bool
    {
        return $course->owner_id === $user->id || Enrollment::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->whereIn('section_id', $course->sections()->select('id'))
            ->exists();
    }

    /**
     * Instructors of any section (and the owner) manage the shared course content;
     * TAs only when granted manage_content.
     */
    public function managesCourse(User $user, Course $course): bool
    {
        if ($course->owner_id === $user->id) {
            return true;
        }

        return Enrollment::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->whereIn('section_id', $course->sections()->select('id'))
            ->get()
            ->contains(fn (Enrollment $e) => $e->grants(TaPermission::ManageContent));
    }

    public function isCourseStaff(User $user, Course $course): bool
    {
        return $course->owner_id === $user->id || Enrollment::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->whereIn('role', [EnrollmentRole::Instructor->value, EnrollmentRole::Ta->value])
            ->whereIn('section_id', $course->sections()->select('id'))
            ->exists();
    }

    public function isInstitutionAdmin(User $user): bool
    {
        return $this->admins[$user->id] ??= InstitutionMember::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->where('role', InstitutionRole::Admin->value)
            ->exists();
    }

    /**
     * Admins and anyone already teaching here may create courses (spec role table).
     */
    /**
     * Anyone in the institution can start a course and teach it: roles are per
     * section, so the same person can teach one class and study in another.
     */
    public function canCreateCourses(User $user): bool
    {
        return InstitutionMember::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->exists();
    }
}
