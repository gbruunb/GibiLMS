<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Development and test stand-in for R2 with the same multipart flow. Part
 * URLs are signed routes of this app (LocalStorageController).
 */
final class LocalFileStorage implements FileStorage
{
    private function disk(): Filesystem
    {
        return Storage::disk('local');
    }

    public function startUpload(string $key, string $mime): string
    {
        $uploadId = Str::lower(Str::random(24));
        $this->disk()->put("multipart/{$uploadId}/.key", $key);

        return $uploadId;
    }

    public function partUrl(string $key, string $uploadId, int $partNumber): string
    {
        return URL::temporarySignedRoute('local-storage.part', now()->addHour(), ['upload' => $uploadId, 'part' => $partNumber]);
    }

    public function storePart(string $uploadId, int $partNumber, string $content): string
    {
        $this->disk()->put("multipart/{$uploadId}/{$partNumber}", $content);

        return hash('xxh128', $content);
    }

    public function uploadedParts(string $key, string $uploadId): array
    {
        $parts = [];

        foreach ($this->disk()->files("multipart/{$uploadId}") as $path) {
            $number = basename($path);

            if (ctype_digit($number)) {
                $parts[] = new UploadPart((int) $number, hash('xxh128', (string) $this->disk()->get($path)));
            }
        }

        usort($parts, fn (UploadPart $a, UploadPart $b) => $a->number <=> $b->number);

        return $parts;
    }

    public function completeUpload(string $key, string $uploadId, array $parts): int
    {
        usort($parts, fn (UploadPart $a, UploadPart $b) => $a->number <=> $b->number);
        $content = '';

        foreach ($parts as $part) {
            $content .= (string) $this->disk()->get("multipart/{$uploadId}/{$part->number}");
        }

        $this->disk()->put("objects/{$key}", $content);
        $this->disk()->deleteDirectory("multipart/{$uploadId}");

        return strlen($content);
    }

    public function abortUpload(string $key, string $uploadId): void
    {
        $this->disk()->deleteDirectory("multipart/{$uploadId}");
    }

    public function temporaryUrl(string $key, string $downloadName, int $minutes = 5): string
    {
        return URL::temporarySignedRoute('local-storage.file', now()->addMinutes($minutes), ['key' => base64_encode($key), 'name' => $downloadName]);
    }

    public function read(string $key): ?string
    {
        return $this->disk()->get("objects/{$key}");
    }

    public function put(string $key, string $content, string $mime): void
    {
        $this->disk()->put("objects/{$key}", $content);
    }

    public function delete(string $key): void
    {
        $this->disk()->delete("objects/{$key}");
    }
}
