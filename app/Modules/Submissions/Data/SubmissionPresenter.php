<?php

namespace App\Modules\Submissions\Data;

use App\Modules\Integrations\Models\Attachment;
use App\Modules\Submissions\Models\SubmissionVersion;

/**
 * Shapes submitted versions and attachments for Inertia props. Used by the
 * student page and the grader, so both show exactly the same files.
 */
final class SubmissionPresenter
{
    /**
     * @return array<string, mixed>
     */
    public static function version(SubmissionVersion $v): array
    {
        return [
            'id' => $v->id,
            'number' => $v->number,
            'submittedAt' => $v->submitted_at->toIso8601String(),
            'receiptCode' => $v->receipt_code,
            'text' => $v->text_body,
            'attachments' => self::attachments($v->attachments),
        ];
    }

    /**
     * @param  iterable<Attachment>  $attachments
     * @return list<array<string, mixed>>
     */
    public static function attachments(iterable $attachments): array
    {
        $out = [];

        foreach ($attachments as $a) {
            $out[] = [
                'id' => $a->id,
                'kind' => $a->kind,
                'title' => $a->title ?? $a->file->original_name ?? $a->url,
                'url' => match (true) {
                    $a->kind === 'link' => $a->url,
                    // Drive template shown "view only": open it in Drive.
                    $a->kind === 'drive' && $a->drive_mode !== null => $a->file?->driveUrl(),
                    // Submitted Drive file: the snapshot, once it exists.
                    $a->file !== null && $a->file->isReady() => route('files.download', ['file' => $a->file->id]),
                    default => null,
                },
                'size' => $a->file?->size,
                'driveUrl' => $a->file?->driveUrl(),
                'driveMode' => $a->drive_mode,
                'fileId' => $a->file?->id,
                'snapshot' => $a->kind === 'drive' && $a->drive_mode === null ? $a->file?->status : null,
                'snapshotError' => $a->kind === 'drive' && $a->drive_mode === null ? $a->file?->snapshot_error : null,
            ];
        }

        return $out;
    }
}
