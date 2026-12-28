<?php

use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Exceptions\StorageUnavailable;
use App\Modules\Integrations\Services\R2FileStorage;
use Aws\Command;
use Aws\Exception\AwsException;
use Aws\MockHandler;
use Aws\S3\S3Client;
use GuzzleHttp\Psr7\Response;
use Illuminate\Support\Facades\Log;
use Tests\Support\Classroom;

/** R2 answering every request with this status and S3 error code. */
function storageAnswering(int $status, string $code): R2FileStorage
{
    $mock = new MockHandler;
    $mock->append(fn (Command $cmd) => new AwsException($code, $cmd, [
        'response' => new Response($status),
        'code' => $code,
    ]));

    return new R2FileStorage(new S3Client([
        'version' => 'latest',
        'region' => 'auto',
        'credentials' => ['key' => 'k', 'secret' => 's'],
        'handler' => $mock,
        'retries' => 0,
    ]), 'bucket');
}

function startUploadWith(R2FileStorage $storage)
{
    app()->instance(FileStorage::class, $storage);
    $class = Classroom::make();

    return test()->actingAs($class->student)
        ->withHeader('Accept-Language', 'th')
        ->postJson($class->url('uploads'), ['name' => 'report.pdf', 'size' => 1000, 'mime' => 'application/pdf']);
}

test('full storage stops the upload with a message to contact the administrator, and is logged', function () {
    Log::spy();

    startUploadWith(storageAnswering(507, 'InsufficientStorage'))
        ->assertStatus(507)
        ->assertJson(['message' => __("The system's file storage is full. Contact your system administrator.")]);

    Log::shouldHaveReceived('critical')->withArgs(fn ($message) => $message === 'File storage is full.');
});

test('a quota error code counts as full even without status 507', function () {
    startUploadWith(storageAnswering(403, 'QuotaExceeded'))->assertStatus(507);
});

test('storage that does not answer asks to try again later', function () {
    startUploadWith(storageAnswering(500, 'InternalError'))
        ->assertStatus(503)
        ->assertJson(['message' => __('File storage is not responding. Try again in a few minutes, or contact your system administrator if it keeps happening.')]);
});

test('other storage errors are not reported as full or down', function () {
    expect(fn () => storageAnswering(400, 'InvalidPart')->startUpload('k', 'application/pdf'))
        ->toThrow(AwsException::class)
        ->not->toThrow(StorageUnavailable::class);
});
