<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Exceptions\StorageUnavailable;
use App\Modules\Integrations\Models\File;
use App\Modules\Integrations\Services\R2Usage;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Registers a pending file and opens a multipart upload. Files live under
 * institutions/{id}/ (spec tenancy rules).
 */
final class StartUpload
{
    public const MAX_PENDING_FILES = 30;

    public const MAX_PENDING_BYTES = 1024 * 1024 * 1024;

    public function __construct(private FileStorage $storage, private R2Usage $usage) {}

    /**
     * @return array{file: File, parts: list<array{number: int, url: string}>, partSize: int}
     */
    public function handle(User $user, string $name, int $size, string $mime): array
    {
        $this->ensureRoomFor($user, $size);

        // Reaching R2's free tier counts as full: we never pay for storage.
        $r2 = config('services.file_storage') === 'r2';
        $parts = max(1, (int) ceil($size / FileStorage::PART_SIZE));
        $blocked = $r2 ? $this->usage->uploadBlocked($size, $parts) : null;

        if ($blocked !== null) {
            throw StorageUnavailable::full(new RuntimeException("R2 free tier reached ({$blocked})."));
        }

        if ($r2) {
            // Start, each part, finish: counted now, before Cloudflare shows them.
            $this->usage->recordClassA($parts + 2);
        }

        $extension = Str::lower(pathinfo($name, PATHINFO_EXTENSION));
        $key = sprintf('institutions/%d/uploads/%s%s', Tenancy::id(), Str::ulid(), $extension !== '' ? ".{$extension}" : '');
        $uploadId = $this->storage->startUpload($key, $mime);

        $file = File::query()->create([
            'uploader_id' => $user->id,
            'storage_key' => $key,
            'original_name' => $name,
            'mime' => $mime,
            'size' => $size,
            'status' => 'pending',
            'upload_id' => $uploadId,
        ]);

        return ['file' => $file, 'parts' => $this->partUrls($file), 'partSize' => FileStorage::PART_SIZE];
    }

    /**
     * Unfinished uploads count against everyone's storage, so one person can
     * only have so many at a time. CleanUpUploads clears abandoned ones.
     */
    private function ensureRoomFor(User $user, int $size): void
    {
        $open = Tenancy::acrossInstitutions(fn () => File::query()
            ->where('uploader_id', $user->id)
            ->where('status', 'pending')
            ->where('created_at', '>', now()->subDay())
            ->toBase()
            ->selectRaw('count(*) as files, coalesce(sum(size), 0) as bytes')
            ->first());

        if ($open !== null && ((int) $open->files >= self::MAX_PENDING_FILES || (int) $open->bytes + $size > self::MAX_PENDING_BYTES)) {
            throw ValidationException::withMessages([
                'size' => __('You have too many unfinished uploads. Finish them, or try again tomorrow.'),
            ]);
        }
    }

    /**
     * @return list<array{number: int, url: string}>
     */
    public function partUrls(File $file): array
    {
        $count = max(1, (int) ceil($file->size / FileStorage::PART_SIZE));

        return array_map(fn (int $n) => [
            'number' => $n,
            'url' => $this->storage->partUrl($file->storage_key, (string) $file->upload_id, $n),
        ], range(1, $count));
    }
}
