<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Jobs\SnapshotDriveFile;
use App\Modules\Integrations\Models\File;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use Throwable;

/**
 * At submit time: one snapshot record per Drive file, stamped with the
 * revision and time seen now, so each version keeps what was handed in (P4).
 * Reading the revision is best effort; the submit never fails because Google
 * is slow. The PDF itself is made by SnapshotDriveFile on the queue.
 */
final class PrepareDriveSnapshots
{
    public function __construct(private GoogleDrive $drive) {}

    /**
     * Call outside any transaction: it may talk to Google.
     *
     * @param  iterable<File>  $driveFiles
     * @return array<int, array{version: string|null, modified: CarbonImmutable|null}> Keyed by file id.
     */
    public function readRevisions(iterable $driveFiles, User $student): array
    {
        $revisions = [];

        foreach ($driveFiles as $file) {
            $account = User::query()->find($file->drive_access_user_id)->googleAccount ?? $student->googleAccount;

            try {
                $meta = $account ? $this->drive->file($account, (string) $file->drive_file_id) : null;
            } catch (Throwable) {
                $meta = null;
            }

            $revisions[$file->id] = ['version' => $meta->version ?? $file->drive_revision_id, 'modified' => $meta->modifiedAt ?? $file->drive_modified_at];
        }

        return $revisions;
    }

    /**
     * Inside the submit transaction: the File the new version points to. The
     * PDF is queued to run after the transaction commits.
     *
     * @param  array{version: string|null, modified: CarbonImmutable|null}  $revision
     */
    public function handle(File $picked, array $revision): File
    {
        $snapshot = File::query()->create([
            'uploader_id' => $picked->uploader_id,
            'storage_key' => sprintf('institutions/%d/snapshots/%s', $picked->institution_id, Str::ulid()),
            'original_name' => $picked->original_name,
            'mime' => $picked->mime,
            'size' => 0,
            'status' => 'pending',
            'drive_file_id' => $picked->drive_file_id,
            'drive_revision_id' => $revision['version'],
            'drive_modified_at' => $revision['modified'],
            'drive_access_user_id' => $picked->drive_access_user_id,
        ]);

        SnapshotDriveFile::dispatch($snapshot->id)->afterCommit();

        return $snapshot;
    }
}
