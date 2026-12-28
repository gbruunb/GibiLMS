<?php

namespace App\Modules\Assignments\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Support\VisibleAssignments;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Support\SectionRoles;
use App\Support\Tenancy\TenantDB;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;

final class AssignmentPolicy
{
    public function __construct(private SectionRoles $roles) {}

    /** The assignment itself and its files, whichever section it is opened from. */
    public function view(User $user, Assignment $assignment): Response
    {
        if ($this->roles->isCourseStaff($user, $assignment->course) || $this->roles->isInstitutionAdmin($user)) {
            return Response::allow();
        }

        $sectionIds = Enrollment::query()->where('user_id', $user->id)->where('status', 'active')->pluck('section_id')->map(fn ($id) => (int) $id)->all();

        return VisibleAssignments::constrain(TenantDB::table('assignments')->where('assignments.id', $assignment->id), 'assignments', array_values($sectionIds), [])->exists()
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    public function manage(User $user, Assignment $assignment): Response
    {
        return Gate::forUser($user)->inspect('manage', $assignment->course);
    }
}
