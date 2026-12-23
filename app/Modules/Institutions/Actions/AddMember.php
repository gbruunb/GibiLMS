<?php

namespace App\Modules\Institutions\Actions;

use App\Models\User;
use App\Modules\Institutions\Enums\InstitutionRole;
use App\Modules\Institutions\Models\InstitutionMember;

/**
 * Makes the user an active member of the current institution. Never lowers an
 * existing admin to member.
 */
final class AddMember
{
    public function handle(User $user, InstitutionRole $role = InstitutionRole::Member, ?string $studentCode = null): InstitutionMember
    {
        $member = InstitutionMember::query()->firstOrNew(['user_id' => $user->id]);

        if (! $member->exists || $role === InstitutionRole::Admin) {
            $member->role = $role;
        }

        $member->status = 'active';
        $member->student_code = $studentCode ?? $member->student_code;
        $member->save();

        return $member;
    }
}
