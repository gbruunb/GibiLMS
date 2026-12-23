<?php

namespace App\Modules\Integrations\Jobs;

use App\Models\User;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Events\SnapshotFailed;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\File;
use App\Support\Tenancy\RestoreInstitution;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Throwable;

/**
 * Exports a submitted Drive file to PDF (or copies the binary) into object
 * storage. The work already counts as submitted; this retries on its own and
 * tells the student only if it finally fails (spec cases table).
 */
final class SnapshotDriveFile implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 5;

    public function __construct(public int $fileId)
    {
        $this->onQueue('snapshots');
    }

    /**
     * @return list<object>
     */
    public function middleware(): array
    {
        return [new RestoreInstitution];
    }

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [60, 300, 900, 1800];
    }

    public function handle(GoogleDrive $drive, FileStorage $storage): void
    {
        $file = File::query()->findOrFail($this->fileId);

        if ($file->isReady()) {
            return;
        }

        $account = User::query()->find($file->drive_access_user_id)?->googleAccount;

        try {
            if ($account === null) {
                throw new GoogleAccessRevoked('The Google account that can read this file is no longer connected.');
            }

            $meta = $drive->file($account, (string) $file->drive_file_id);
            $snapshot = $drive->snapshot($account, $meta);
        } catch (GoogleAccessRevoked $e) {
            $this->fail($e);

            return;
        } catch (DriveRequestFailed $e) {
            if (! $e->retryable) {
                $this->fail($e);

                return;
            }

            throw $e;
        }

        $key = $file->storage_key.'.'.$snapshot['extension'];
        $storage->put($key, $snapshot['content'], $snapshot['mime']);

        $file->update([
            'storage_key' => $key,
            'original_name' => pathinfo($file->original_name, PATHINFO_FILENAME).'.'.$snapshot['extension'],
            'mime' => $snapshot['mime'],
            'size' => strlen($snapshot['content']),
            'sha256' => hash('sha256', $snapshot['content']),
            'status' => 'ready',
            'snapshot_error' => null,
        ]);
    }

    public function failed(?Throwable $e): void
    {
        $file = File::query()->find($this->fileId);

        if ($file === null) {
            return;
        }

        $file->update(['status' => 'failed', 'snapshot_error' => mb_substr((string) $e?->getMessage(), 0, 250)]);
        SnapshotFailed::dispatch($file);
    }
}
