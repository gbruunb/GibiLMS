<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use App\Modules\Integrations\Exceptions\StorageUnavailable;
use App\Support\DownloadName;
use Aws\Exception\AwsException;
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
        return $this->guard(fn () => (string) $this->client->createMultipartUpload([
            'Bucket' => $this->bucket,
            'Key' => $key,
            'ContentType' => $mime,
        ])->get('UploadId'));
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
        $parts = $this->guard(fn () => $this->client->listParts(['Bucket' => $this->bucket, 'Key' => $key, 'UploadId' => $uploadId])->get('Parts')) ?? [];

        return array_values(array_map(fn (array $p) => new UploadPart((int) $p['PartNumber'], trim((string) $p['ETag'], '"')), $parts));
    }

    public function completeUpload(string $key, string $uploadId, array $parts): int
    {
        return $this->guard(function () use ($key, $uploadId, $parts) {
            $this->client->completeMultipartUpload([
                'Bucket' => $this->bucket,
                'Key' => $key,
                'UploadId' => $uploadId,
                'MultipartUpload' => ['Parts' => array_map(fn (UploadPart $p) => ['PartNumber' => $p->number, 'ETag' => $p->etag], $parts)],
            ]);

            return (int) $this->client->headObject(['Bucket' => $this->bucket, 'Key' => $key])->get('ContentLength');
        });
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
            'ResponseContentDisposition' => DownloadName::contentDisposition($downloadName),
        ]);

        return (string) $this->client->createPresignedRequest($command, "+{$minutes} minutes")->getUri();
    }

    public function delete(string $key): void
    {
        $this->client->deleteObject(['Bucket' => $this->bucket, 'Key' => $key]);
    }

    /**
     * A full bucket, or storage that does not answer, becomes a message people
     * can act on. Other errors (a wrong part, a missing upload) pass through.
     *
     * @template T
     *
     * @param  callable(): T  $call
     * @return T
     */
    private function guard(callable $call): mixed
    {
        try {
            return $call();
        } catch (AwsException $e) {
            $status = $e->getStatusCode();
            $code = (string) $e->getAwsErrorCode();

            if ($status === 507 || in_array($code, ['QuotaExceeded', 'InsufficientStorage', 'StorageQuotaExceeded'], true)) {
                throw StorageUnavailable::full($e);
            }

            if ($status === null || $status >= 500) {
                throw StorageUnavailable::down($e);
            }

            throw $e;
        }
    }
}
