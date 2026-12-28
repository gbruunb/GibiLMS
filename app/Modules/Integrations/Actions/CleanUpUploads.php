<?php

namespace App\Modules\Integrations\Actions;

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Models\File;
use App\Support\Tenancy\Tenancy;
use Throwable;

/**
 * Drops uploads that were started a day ago and never finished, so their
 * parts stop taking up storage nobody can see. Runs every hour.
 */
final class CleanUpUploads
{
    public function __construct(private FileStorage $storage) {}

    public function handle(): int
    {
        $stale = Tenancy::acrossInstitutions(fn () => File::query()
            ->where('status', 'pending')
            ->where('created_at', '<=', now()->subDay())
            ->limit(500)
            ->get());
        $cleaned = 0;

        foreach ($stale as $file) {
            try {
                $this->storage->abortUpload($file->storage_key, (string) $file->upload_id);
                Tenancy::run($file->institution_id, fn () => $file->update(['status' => 'failed', 'upload_id' => null]));
                $cleaned++;
            } catch (Throwable $e) {
                // Tried again next hour; the others go on.
                report($e);
            }
        }

        return $cleaned;
    }
}
