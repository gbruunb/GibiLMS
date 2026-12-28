<?php

namespace App\Modules\Assignments\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\Material;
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

        return $material->isPublished() && Gate::forUser($user)->allows('view', $material->course)
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function manage(User $user, Material $material): Response
    {
        return Gate::forUser($user)->inspect('manage', $material->course);
    }
}
