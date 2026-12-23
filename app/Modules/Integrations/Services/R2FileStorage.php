<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use Aws\S3\S3Client;

/**
 * Cloudflare R2 through its S3 API (config filesystems.disks.r2).
 * The bucket must allow CORS PUT from APP_URL and expose the ETag header.
 */
final class R2FileStorage implements FileStorage
{
    public function __construct(private S3Client $client, private string $bucket) {}

    public static function fromConfig(): self
    {
        /** @var array<string, string> $config */
        $config = config('filesystems.disks.r2');

        return new self(new S3Client([
            'version' => 'latest',
            'region' => $config['region'] ?: 'auto',
            'endpoint' => $config['endpoint'],
            'use_path_style_endpoint' => true,
            'credentials' => ['key' => $config['key'], 'secret' => $config['secret']],
        ]), $config['bucket']);
    }

    public function startUpload(string $key, string $mime): string
    {
        return (string) $this->client->createMultipartUpload([
            'Bucket' => $this->bucket,
            'Key' => $key,
            'ContentType' => $mime,
        ])->get('UploadId');
    }

    public function partUrl(string $key, string $uploadId, int $partNumber): string
    {
        $command = $this->client->getCommand('UploadPart', [
            'Bucket' => $this->bucket,
            'Key' => $key,
            'UploadId' => $uploadId,
            'PartNumber' => $partNumber,
        ]);

        return (string) $this->client->createPresignedRequest($command, '+60 minutes')->getUri();
    }

    public function uploadedParts(string $key, string $uploadId): array
    {
        $parts = $this->client->listParts(['Bucket' => $this->bucket, 'Key' => $key, 'UploadId' => $uploadId])->get('Parts') ?? [];

        return array_values(array_map(fn (array $p) => new UploadPart((int) $p['PartNumber'], trim((string) $p['ETag'], '"')), $parts));
    }

    public function completeUpload(string $key, string $uploadId, array $parts): int
    {
        $this->client->completeMultipartUpload([
            'Bucket' => $this->bucket,
            'Key' => $key,
            'UploadId' => $uploadId,
            'MultipartUpload' => ['Parts' => array_map(fn (UploadPart $p) => ['PartNumber' => $p->number, 'ETag' => $p->etag], $parts)],
        ]);

        return (int) $this->client->headObject(['Bucket' => $this->bucket, 'Key' => $key])->get('ContentLength');
    }

    public function abortUpload(string $key, string $uploadId): void
    {
        $this->client->abortMultipartUpload(['Bucket' => $this->bucket, 'Key' => $key, 'UploadId' => $uploadId]);
    }

    public function temporaryUrl(string $key, string $downloadName, int $minutes = 5): string
    {
        $command = $this->client->getCommand('GetObject', [
            'Bucket' => $this->bucket,
            'Key' => $key,
            'ResponseContentDisposition' => 'attachment; filename*=UTF-8\'\''.rawurlencode($downloadName),
        ]);

        return (string) $this->client->createPresignedRequest($command, "+{$minutes} minutes")->getUri();
    }

    public function put(string $key, string $content, string $mime): void
    {
        $this->client->putObject(['Bucket' => $this->bucket, 'Key' => $key, 'Body' => $content, 'ContentType' => $mime]);
    }

    public function delete(string $key): void
    {
        $this->client->deleteObject(['Bucket' => $this->bucket, 'Key' => $key]);
    }
}
