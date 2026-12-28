<?php

namespace App\Modules\Courses\Policies;

use App\Models\User;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Support\SectionRoles;
use Illuminate\Auth\Access\Response;

final class AnnouncementPolicy
{
    public function __construct(private SectionRoles $roles) {}

    /** Anyone in the section reads a post and its thread. */
    public function view(User $user, Announcement $announcement): Response
    {
        return $this->roles->isStaff($user, $announcement->section_id) || $this->roles->role($user, $announcement->section_id) !== null
            ? Response::allow()
            : Response::denyAsNotFound();
    }

    /** Replies are for discussion posts; announcements stay one-way. */
    public function reply(User $user, Announcement $announcement): Response
    {
        return $announcement->kind === 'discussion' && $this->view($user, $announcement)->allowed()
            ? Response::allow()
            : Response::deny(__('Replies are only for discussion posts.'));
    }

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
