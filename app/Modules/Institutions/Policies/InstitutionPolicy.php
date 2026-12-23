<?php

namespace App\Modules\Institutions\Policies;

use App\Models\User;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Institutions\Models\Institution;

final class InstitutionPolicy
{
    public function __construct(private SectionRoles $roles) {}

    /** Platform admins only (spec role table). */
    public function create(User $user): bool
    {
        return $user->is_platform_admin;
    }

    /** Settings, members and admin appointments of one institution. */
    public function administer(User $user, Institution $institution): bool
    {
        return $user->is_platform_admin || $this->roles->isInstitutionAdmin($user);
    }
}
