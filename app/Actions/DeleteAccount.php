<?php

namespace App\Actions;

use App\Models\User;
use App\Modules\Courses\Models\Course;
use App\Modules\Submissions\Models\Submission;
use App\Support\Tenancy\Tenancy;

/**
 * Removes an account that has no records tied to it. Coursework, grades and
 * courses follow the university's retention rules (PDPA section of the spec),
 * so an account that has them is not deleted by its owner.
 */
final class DeleteAccount
{
    /** Why this account cannot be deleted, or null when it can. */
    public function blockedReason(User $user): ?string
    {
        return Tenancy::acrossInstitutions(fn () => match (true) {
            Course::query()->where('owner_id', $user->id)->exists() => (string) __('You own a course, so this account cannot be deleted here. Ask your university admin.'),
            Submission::query()->where('user_id', $user->id)->exists() => (string) __('You have coursework or grades that the university must keep, so this account cannot be deleted here. Ask your university admin.'),
            default => null,
        });
    }

    public function handle(User $user): void
    {
        $user->delete();
    }
}
