<?php

namespace App\Modules\Assignments\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;

final class MaterialPolicy
{
    /** Published: everyone in the course. Draft: only those who manage it. */
    public function view(User $user, Material $material): Response
    {
        if (Gate::forUser($user)->allows('manage', $material->course)) {
            return Response::allow();
        }

        if (! $material->isPublished()) {
            return Response::denyAsNotFound();
        }

        // Only the sections it is meant for (all of them when none are chosen).
        $roles = app(SectionRoles::class);
        foreach ($material->targetSectionIds() as $sectionId) {
            if ($roles->role($user, $sectionId) !== null) {
                return Response::allow();
            }
        }

        return Response::denyAsNotFound();
    }

    public function manage(User $user, Material $material): Response
    {
        return Gate::forUser($user)->inspect('manage', $material->course);
    }
}
