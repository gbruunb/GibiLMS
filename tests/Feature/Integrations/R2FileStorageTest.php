<?php

use App\Modules\Integrations\Data\UploadPart;
use App\Modules\Integrations\Services\R2FileStorage;
use Aws\CommandInterface;
use Aws\MockHandler;
use Aws\Result;
use Aws\S3\S3Client;

/*
 * R2 through the S3 SDK with answers queued in a MockHandler: what each call
 * asks R2 for and how the answer is read. Failures are in StorageFullTest.
 */

function r2(MockHandler $mock): R2FileStorage
{
    return new R2FileStorage(new S3Client([
        'version' => 'latest',
        'region' => 'auto',
        'endpoint' => 'https://r2.test',
        'use_path_style_endpoint' => true,
        'credentials' => ['key' => 'k', 'secret' => 's'],
        'handler' => $mock,
    ]), 'bucket');
}

test('an upload starts with its type and gives back the upload id', function () {
    $mock = new MockHandler([new Result(['UploadId' => 'up-1'])]);

    expect(r2($mock)->startUpload('a/report.pdf', 'application/pdf'))->toBe('up-1');

    $command = $mock->getLastCommand();
    expect($command->getName())->toBe('CreateMultipartUpload')
        ->and($command->toArray())->toMatchArray(['Bucket' => 'bucket', 'Key' => 'a/report.pdf', 'ContentType' => 'application/pdf']);
});

test('the parts already stored are read with their ETags unquoted, so an upload can resume', function () {
    $mock = new MockHandler([new Result(['Parts' => [['PartNumber' => 1, 'ETag' => '"e1"'], ['PartNumber' => 2, 'ETag' => '"e2"']]]), new Result([])]);
    $storage = r2($mock);

    expect($storage->uploadedParts('k', 'up-1'))->toEqual([new UploadPart(1, 'e1'), new UploadPart(2, 'e2')])
        ->and($storage->uploadedParts('k', 'up-2'))->toBe([]);
});

test('completing sends the parts in order and returns the stored size', function () {
    $sent = [];
    $mock = new MockHandler([
        function (CommandInterface $cmd) use (&$sent) {
            $sent = $cmd['MultipartUpload']['Parts'];

            return new Result([]);
        },
        new Result(['ContentLength' => 12345]),
    ]);

    expect(r2($mock)->completeUpload('k', 'up-1', [new UploadPart(1, 'e1'), new UploadPart(2, 'e2')]))->toBe(12345)
        ->and($sent)->toBe([['PartNumber' => 1, 'ETag' => 'e1'], ['PartNumber' => 2, 'ETag' => 'e2']])
        ->and($mock->getLastCommand()->getName())->toBe('HeadObject');
});

test('links are signed and short-lived, and a download keeps its Thai name', function () {
    $storage = r2(new MockHandler);

    $part = $storage->partUrl('k', 'up-1', 3);
    expect($part)->toStartWith('https://r2.test/bucket/k?')->toContain('partNumber=3')->toContain('uploadId=up-1')->toContain('X-Amz-Expires=3600');

    $download = urldecode($storage->temporaryUrl('k', 'รายงาน.pdf'));
    expect($download)->toContain('X-Amz-Expires=300')->toContain("filename*=UTF-8''".rawurlencode('รายงาน.pdf'));
});

test('abort and delete call R2 with the key', function () {
    $mock = new MockHandler([new Result([]), new Result([])]);
    $storage = r2($mock);

    $storage->abortUpload('k', 'up-1');
    expect($mock->getLastCommand()->getName())->toBe('AbortMultipartUpload');

    $storage->delete('k');
    expect($mock->getLastCommand()->toArray())->toMatchArray(['Bucket' => 'bucket', 'Key' => 'k']);
});
