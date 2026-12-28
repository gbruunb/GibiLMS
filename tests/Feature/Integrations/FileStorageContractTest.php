<?php

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Data\UploadPart;
use App\Modules\Integrations\Services\LocalFileStorage;
use App\Modules\Integrations\Services\R2FileStorage;
use Aws\S3\S3Client;
use GuzzleHttp\Client;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/*
 * One set of tests for every FileStorage: the local stand-in used in
 * development and an S3 server like R2 (MinIO). The browser only sees part
 * URLs, ETags and download links, so those must behave the same on both.
 * MinIO runs when MINIO_ENDPOINT is set (a service container in CI).
 */

/**
 * @return array{storage: FileStorage, put: Closure(string, string): string, get: Closure(string): array{0: string, 1: string}}
 */
function storageDriver(string $name): array
{
    if ($name === 'local') {
        app()->instance(FileStorage::class, $storage = new LocalFileStorage);

        return [
            'storage' => $storage,
            'put' => fn (string $url, string $body) => test()->call('PUT', $url, content: $body)->assertOk()->headers->get('ETag'),
            'get' => function (string $url) {
                $response = test()->get($url)->assertOk();

                return [$response->getContent(), $response->headers->get('Content-Disposition')];
            },
        ];
    }

    $endpoint = env('MINIO_ENDPOINT') ?: test()->markTestSkipped('MINIO_ENDPOINT is not set.');
    $client = new S3Client([
        'version' => 'latest',
        'region' => 'auto',
        'endpoint' => $endpoint,
        'use_path_style_endpoint' => true,
        'credentials' => ['key' => env('MINIO_KEY', 'minioadmin'), 'secret' => env('MINIO_SECRET', 'minioadmin')],
    ]);
    $bucket = 'contract-'.Str::lower(Str::random(8));
    $client->createBucket(['Bucket' => $bucket]);
    test()->beforeApplicationDestroyed(function () use ($client, $bucket) {
        foreach ($client->listObjectsV2(['Bucket' => $bucket])->get('Contents') ?? [] as $object) {
            $client->deleteObject(['Bucket' => $bucket, 'Key' => $object['Key']]);
        }
        $client->deleteBucket(['Bucket' => $bucket]);
    });
    $http = new Client(['http_errors' => true]);

    return [
        'storage' => new R2FileStorage($client, $bucket),
        'put' => fn (string $url, string $body) => $http->put($url, ['body' => $body])->getHeaderLine('ETag'),
        'get' => function (string $url) use ($http) {
            $response = $http->get($url);

            return [(string) $response->getBody(), $response->getHeaderLine('Content-Disposition')];
        },
    ];
}

/** S3 needs every part but the last to be at least 5 MB. */
function parts(): array
{
    return [str_repeat('a', 5 * 1024 * 1024), 'tail'];
}

dataset('storages', ['local', 'minio']);

test('a file uploaded in parts comes back whole under its Thai name', function (string $name) {
    ['storage' => $storage, 'put' => $put, 'get' => $get] = storageDriver($name);
    [$one, $two] = parts();

    $upload = $storage->startUpload('i1/report.pdf', 'application/pdf');
    $etags = [1 => $put($storage->partUrl('i1/report.pdf', $upload, 1), $one), 2 => $put($storage->partUrl('i1/report.pdf', $upload, 2), $two)];
    $size = $storage->completeUpload('i1/report.pdf', $upload, [new UploadPart(1, trim($etags[1], '"')), new UploadPart(2, trim($etags[2], '"'))]);

    expect($size)->toBe(strlen($one) + strlen($two));

    [$body, $disposition] = $get($storage->temporaryUrl('i1/report.pdf', 'รายงาน.pdf'));
    expect(strlen($body))->toBe($size)
        ->and(str_ends_with($body, 'atail'))->toBeTrue()
        ->and($disposition)->toContain("filename*=UTF-8''".rawurlencode('รายงาน.pdf'));
})->with('storages');

test('an interrupted upload lists the parts it has, with the ETags the browser saw, and resumes', function (string $name) {
    ['storage' => $storage, 'put' => $put] = storageDriver($name);
    [$one, $two] = parts();

    $upload = $storage->startUpload('i1/big.zip', 'application/zip');
    expect($storage->uploadedParts('i1/big.zip', $upload))->toBe([]);

    $etag = trim($put($storage->partUrl('i1/big.zip', $upload, 1), $one), '"');
    $stored = $storage->uploadedParts('i1/big.zip', $upload);
    expect($stored)->toEqual([new UploadPart(1, $etag)]);

    $put($storage->partUrl('i1/big.zip', $upload, 2), $two);
    $all = $storage->uploadedParts('i1/big.zip', $upload);
    expect(array_map(fn (UploadPart $p) => $p->number, $all))->toBe([1, 2])
        ->and($storage->completeUpload('i1/big.zip', $upload, $all))->toBe(strlen($one) + strlen($two));
})->with('storages');

test('a part sent again replaces the first copy', function (string $name) {
    ['storage' => $storage, 'put' => $put] = storageDriver($name);

    $upload = $storage->startUpload('i1/note.txt', 'text/plain');
    $put($storage->partUrl('i1/note.txt', $upload, 1), 'first');
    $etag = trim($put($storage->partUrl('i1/note.txt', $upload, 1), 'second'), '"');

    expect($storage->uploadedParts('i1/note.txt', $upload))->toEqual([new UploadPart(1, $etag)])
        ->and($storage->completeUpload('i1/note.txt', $upload, [new UploadPart(1, $etag)]))->toBe(6);
})->with('storages');

test('an aborted upload and a deleted file are gone', function (string $name) {
    ['storage' => $storage, 'put' => $put, 'get' => $get] = storageDriver($name);

    $aborted = $storage->startUpload('i1/x.txt', 'text/plain');
    $put($storage->partUrl('i1/x.txt', $aborted, 1), 'x');
    $storage->abortUpload('i1/x.txt', $aborted);

    $upload = $storage->startUpload('i1/y.txt', 'text/plain');
    $etag = trim($put($storage->partUrl('i1/y.txt', $upload, 1), 'y'), '"');
    $storage->completeUpload('i1/y.txt', $upload, [new UploadPart(1, $etag)]);
    $url = $storage->temporaryUrl('i1/y.txt', 'y.txt');
    $storage->delete('i1/y.txt');

    expect(fn () => $get($url))->toThrow(Throwable::class);
})->with('storages');
