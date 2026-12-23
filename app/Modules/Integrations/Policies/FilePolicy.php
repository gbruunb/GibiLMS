<?php

namespace App\Modules\Integrations\Policies;

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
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
                $a->attachable instanceof Assignment => Gate::forUser($user)->allows('view', $a->attachable->course),
                default => false,
            });

        return $visible ? Response::allow() : Response::denyAsNotFound();
    }

    public function upload(User $user, File $file): bool
    {
        return $file->uploader_id === $user->id;
    }
}
