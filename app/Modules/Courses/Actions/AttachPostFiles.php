<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Integrations\Models\Attachment;
use App\Modules\Integrations\Models\File;
use Illuminate\Database\Eloquent\Model;

/**
 * Files and images placed in a post or reply (as `/u/.../files/{id}` links)
 * belong to it, so everyone who can read the post can open them (FilePolicy).
 * Only the author's own uploads count.
 */
final class AttachPostFiles
{
    public function handle(Model $attachable, User $author, string $body): void
    {
        preg_match_all('#/files/(\d+)#', $body, $matches);
        $ids = array_unique(array_map('intval', $matches[1]));

        if ($ids === []) {
            return;
        }

        $files = File::query()->whereIn('id', $ids)->where('uploader_id', $author->id)->pluck('id');

        foreach ($files as $position => $fileId) {
            Attachment::query()->firstOrCreate(
                ['attachable_type' => $attachable->getMorphClass(), 'attachable_id' => $attachable->getKey(), 'file_id' => $fileId],
                ['kind' => 'file', 'position' => $position],
            );
        }
    }
}
