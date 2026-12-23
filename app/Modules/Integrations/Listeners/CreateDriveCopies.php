<?php

namespace App\Modules\Integrations\Listeners;

use App\Modules\Assignments\Events\AssignmentPublished;
use App\Modules\Integrations\Jobs\CopyDriveTemplate;
use App\Modules\Integrations\Models\Attachment;

/** On publish, start personal copies for every "copy per student" template. */
final class CreateDriveCopies
{
    public function handle(AssignmentPublished $event): void
    {
        $as = $event->assignmentSection;

        Attachment::query()
            ->where('attachable_type', $as->assignment->getMorphClass())
            ->where('attachable_id', $as->assignment_id)
            ->where('kind', 'drive')
            ->where('drive_mode', 'copy')
            ->pluck('file_id')
            ->each(fn ($fileId) => CopyDriveTemplate::dispatch($as->id, (int) $fileId));
    }
}
