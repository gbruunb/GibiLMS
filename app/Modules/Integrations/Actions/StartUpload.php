<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Models\File;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Str;

/**
 * Registers a pending file and opens a multipart upload. Files live under
 * institutions/{id}/ (spec tenancy rules).
 */
final class StartUpload
{
    public function __construct(private FileStorage $storage) {}

    /**
     * @return array{file: File, parts: list<array{number: int, url: string}>, partSize: int}
     */
    public function handle(User $user, string $name, int $size, string $mime): array
    {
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
