<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Section;
use App\Modules\Institutions\Actions\AddMember;

/**
 * Puts a user in a section, joining the institution first if needed. An
 * existing staff role is never downgraded to student by a join code.
 */
final class EnrollUser
{
    public function __construct(private AddMember $addMember) {}

    public function handle(Section $section, User $user, EnrollmentRole $role, ?string $studentCode = null): Enrollment
    {
        $this->addMember->handle($user, studentCode: $studentCode);

        $enrollment = Enrollment::query()->firstOrNew([
            'section_id' => $section->id,
            'user_id' => $user->id,
        ]);

        $keepsStaffRole = $enrollment->exists
            && $enrollment->status === 'active'
            && $enrollment->role->isStaff()
            && $role === EnrollmentRole::Student;

        if (! $keepsStaffRole) {
            $enrollment->role = $role;
        }

        $enrollment->status = 'active';
        $enrollment->permissions ??= [];
        $enrollment->save();

        return $enrollment;
    }
}
