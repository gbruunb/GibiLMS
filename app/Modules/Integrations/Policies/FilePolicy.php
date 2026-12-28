<?php

namespace App\Modules\Integrations\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Comment;
use App\Modules\Integrations\Models\Attachment;
use App\Modules\Integrations\Models\File;
use App\Modules\Submissions\Models\SubmissionVersion;
use Illuminate\Auth\Access\Response;
use Illuminate\Support\Facades\Gate;

/**
 * A file is visible to its uploader and to whoever may see what it is attached to.
 */
final class FilePolicy
{
    public function view(User $user, File $file): Response
    {
        if ($file->uploader_id === $user->id) {
            return Response::allow();
        }

        $visible = Attachment::query()->with('attachable')->where('file_id', $file->id)->get()
            ->contains(fn (Attachment $a) => match (true) {
                $a->attachable instanceof SubmissionVersion => Gate::forUser($user)->allows('view', $a->attachable->submission),
                // Published to a section they are in; drafts stay with the staff.
                $a->attachable instanceof Assignment => Gate::forUser($user)->allows('view', $a->attachable),
                // A draft material's files stay with the staff until it is published.
                $a->attachable instanceof Material => Gate::forUser($user)->allows('view', $a->attachable),
                // Images and files in a post or a thread reply: anyone who can read it.
                $a->attachable instanceof Announcement => Gate::forUser($user)->allows('view', $a->attachable),
                $a->attachable instanceof Comment && $a->attachable->commentable instanceof Announcement => Gate::forUser($user)->allows('view', $a->attachable->commentable),
                default => false,
            });

        return $visible ? Response::allow() : Response::denyAsNotFound();
    }

    public function upload(User $user, File $file): bool
    {
        return $file->uploader_id === $user->id;
    }
}
