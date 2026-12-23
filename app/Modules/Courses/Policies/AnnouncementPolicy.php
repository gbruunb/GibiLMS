<?php

namespace App\Modules\Courses\Policies;

use App\Models\User;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Auth\Access\Response;

final class AnnouncementPolicy
{
    public function __construct(private SectionRoles $roles) {}

    public function pin(User $user, Announcement $announcement): Response
    {
        return $this->roles->isStaff($user, $announcement->section_id) ? Response::allow() : Response::denyAsNotFound();
    }

    public function delete(User $user, Announcement $announcement): Response
    {
        return $announcement->author_id === $user->id || $this->roles->isStaff($user, $announcement->section_id)
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
