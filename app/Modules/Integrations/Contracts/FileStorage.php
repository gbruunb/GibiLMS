<?php

namespace App\Modules\Integrations\Contracts;

use App\Modules\Integrations\Data\UploadPart;

/**
 * Object storage for coursework. The browser uploads parts straight to the
 * storage through presigned URLs, never through the web app (spec hosting).
 */
interface FileStorage
{
    public const PART_SIZE = 8 * 1024 * 1024;

    /**
     * @return string Upload id for the following calls.
     */
    public function startUpload(string $key, string $mime): string;

    /**
     * Presigned URL the browser PUTs one part to.
     */
    public function partUrl(string $key, string $uploadId, int $partNumber): string;

    /**
     * Parts already stored, so an interrupted upload continues where it stopped (P6).
     *
     * @return list<UploadPart>
     */
    public function uploadedParts(string $key, string $uploadId): array;

    /**
     * @param  list<UploadPart>  $parts
     * @return int Final size in bytes.
     */
    public function completeUpload(string $key, string $uploadId, array $parts): int;

    public function abortUpload(string $key, string $uploadId): void;

    /**
     * Download link valid for $minutes (spec: 5 minutes).
     */
    public function temporaryUrl(string $key, string $downloadName, int $minutes = 5): string;

    /** Server-side write, used for Drive snapshots made by the queue. */
    public function put(string $key, string $content, string $mime): void;

    public function delete(string $key): void;
}
