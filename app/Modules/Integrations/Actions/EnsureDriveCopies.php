<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Integrations\Jobs\CopyDriveTemplate;
use App\Modules\Integrations\Models\Attachment;
use App\Modules\Integrations\Models\DriveCopy;

/**
 * A student's copies for one assignment. A student who joined after
 * publishing gets their copy queued the first time they open the work.
 */
final class EnsureDriveCopies
{
    /**
     * @return list<array{id: int, title: string, status: string, url: string|null, error: string|null}>
     */
    public function handle(AssignmentSection $as, User $student): array
    {
        $templates = Attachment::query()->with('file')
            ->where('attachable_type', $as->assignment->getMorphClass())
            ->where('attachable_id', $as->assignment_id)
            ->where('kind', 'drive')->where('drive_mode', 'copy')
            ->get();

        $out = [];

        foreach ($templates as $template) {
            $copy = DriveCopy::query()->where('assignment_section_id', $as->id)->where('template_file_id', $template->file_id)->where('user_id', $student->id)->first();

            if ($copy === null && $as->isVisibleToStudents()) {
                CopyDriveTemplate::dispatch($as->id, (int) $template->file_id, [$student->id]);
            }

            $out[] = [
                'id' => $copy->id ?? 0,
                'title' => (string) $template->file?->original_name,
                'status' => $copy->status ?? 'pending',
                'url' => $copy?->url(),
                'error' => $copy?->error,
            ];
        }

        return $out;
    }
}
