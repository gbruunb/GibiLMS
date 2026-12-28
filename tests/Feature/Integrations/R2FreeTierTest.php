<?php

use App\Models\User;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Models\File;
use App\Modules\Integrations\Services\R2Usage;
use Illuminate\Http\Client\Factory;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\Classroom;

/**
 * Cloudflare answering with this much storage (bytes, per bucket) and these
 * request counts this month.
 *
 * @param  array<string, int>  $buckets
 * @param  array<string, int>  $actions
 */
function cloudflareReports(array $buckets, array $actions): void
{
    config([
        'services.cloudflare.account_id' => 'acc',
        'services.cloudflare.api_token' => 'token',
        'services.cloudflare.free' => ['storage_bytes' => 1000, 'class_a' => 100, 'class_b' => 1000],
        'services.cloudflare.reserve_percent' => 0,
        'services.file_storage' => 'r2',
    ]);
    Cache::forget('r2-usage');
    // A fresh fake each time: Http::fake() adds stubs, and the first match wins.
    Http::swap(new Factory);
    Http::preventStrayRequests();

    $storage = [];
    foreach ($buckets as $bucket => $bytes) {
        // Newest first, as the query orders it; an older reading must be ignored.
        $storage[] = ['max' => ['payloadSize' => $bytes, 'metadataSize' => 0], 'dimensions' => ['datetime' => '2026-12-27T10:00:00Z', 'bucketName' => $bucket]];
        $storage[] = ['max' => ['payloadSize' => 1, 'metadataSize' => 0], 'dimensions' => ['datetime' => '2026-12-26T10:00:00Z', 'bucketName' => $bucket]];
    }

    Http::fake(['api.cloudflare.com/*' => Http::response(['data' => ['viewer' => ['accounts' => [[
        'storage' => $storage,
        'operations' => collect($actions)->map(fn ($n, $action) => ['sum' => ['requests' => $n], 'dimensions' => ['actionType' => $action]])->values()->all(),
    ]]]], 'errors' => null])]);
}

/** Storage that fails the test if an upload reaches it. */
function storageMustNotBeCalled(): void
{
    app()->instance(FileStorage::class, Mockery::mock(FileStorage::class)->shouldNotReceive('startUpload')->getMock());
}

test('usage adds the latest reading of every bucket and counts requests by class', function () {
    cloudflareReports(['dev' => 300, 'prod' => 200], ['PutObject' => 5, 'UploadPart' => 10, 'GetObject' => 40, 'HeadObject' => 2, 'DeleteObject' => 99]);

    $usage = app(R2Usage::class)->snapshot();

    expect($usage['ok'])->toBeTrue()
        ->and($usage['storage']['cloudflare'])->toBe(500)
        ->and($usage['classA']['used'])->toBe(15)
        ->and($usage['classB']['used'])->toBe(42);

    Http::assertSent(fn ($request) => $request->hasHeader('Authorization', 'Bearer token')
        && $request['variables']['accountTag'] === 'acc');
});

test('an upload that would pass the free storage stops as full before reaching R2', function () {
    cloudflareReports(['dev' => 900], []);
    storageMustNotBeCalled();
    $class = Classroom::make();

    $this->actingAs($class->student)->postJson($class->url('uploads'), ['name' => 'big.pdf', 'size' => 200, 'mime' => 'application/pdf'])
        ->assertStatus(507)
        ->assertJson(['message' => __("The system's file storage is full. Contact your system administrator.")]);
});

test('running out of free write requests also counts as full', function () {
    cloudflareReports(['dev' => 0], ['UploadPart' => 99]);
    storageMustNotBeCalled();
    $class = Classroom::make();

    $this->actingAs($class->student)->postJson($class->url('uploads'), ['name' => 'a.pdf', 'size' => 10, 'mime' => 'application/pdf'])
        ->assertStatus(507);
});

test('downloads stop once free read requests are used up', function () {
    cloudflareReports(['dev' => 0], ['GetObject' => 1000]);
    $class = Classroom::make();
    $file = $class->run(fn () => File::query()->create(['uploader_id' => $class->student->id, 'storage_key' => 'k', 'original_name' => 'a.pdf', 'mime' => 'application/pdf', 'size' => 1, 'status' => 'ready']));

    $this->actingAs($class->student)->from($class->url('my-work'))->get($class->url("files/{$file->id}"))
        ->assertRedirect($class->url('my-work'))
        ->assertInertiaFlash('toast.type', 'error');
});

test('without Cloudflare the storage limit still applies from our own files, and requests are not counted', function () {
    config([
        'services.cloudflare.account_id' => null,
        'services.cloudflare.free.storage_bytes' => 1000,
        'services.cloudflare.reserve_percent' => 0,
    ]);
    Cache::forget('r2-usage');
    Http::fake();
    $class = Classroom::make();
    $class->run(fn () => File::query()->create(['uploader_id' => $class->student->id, 'storage_key' => 'k2', 'original_name' => 'b.pdf', 'mime' => 'application/pdf', 'size' => 950, 'status' => 'ready']));

    $usage = app(R2Usage::class)->snapshot();
    expect($usage['configured'])->toBeFalse()
        ->and($usage['storage']['used'])->toBe(950)
        ->and($usage['classA']['used'])->toBeNull()
        ->and(app(R2Usage::class)->uploadBlocked(100, 1))->toBe('storage')
        ->and(app(R2Usage::class)->downloadBlocked())->toBeFalse();
    Http::assertNothingSent();
});

test('a Cloudflare error is shown, not thrown', function () {
    config(['services.cloudflare.account_id' => 'acc', 'services.cloudflare.api_token' => 'bad']);
    Cache::forget('r2-usage');
    Http::fake(['api.cloudflare.com/*' => Http::response(['data' => null, 'errors' => [['message' => 'not authorized for that account']]], 200)]);

    $usage = app(R2Usage::class)->snapshot();
    expect($usage['ok'])->toBeFalse()->and($usage['error'])->toBe('not authorized for that account');
});

test('only platform admins see the usage card and can refresh it', function () {
    cloudflareReports(['dev' => 250], ['PutObject' => 10]);
    $admin = User::factory()->create();
    $admin->forceFill(['is_platform_admin' => true])->save();

    $this->actingAs($admin)->get('/platform/institutions')
        ->assertInertia(fn ($page) => $page->loadDeferredProps(fn ($p) => $p
            ->where('r2.storage.used', 250)
            ->where('r2.classA.used', 10)
            ->where('r2.storage.limit', 1000)));
    $this->post('/platform/storage/refresh')->assertRedirect();

    $class = Classroom::make();
    $this->actingAs($class->instructor)->post('/platform/storage/refresh')->assertForbidden();
});

test('requests this app starts count at once, before Cloudflare shows them', function () {
    cloudflareReports(['dev' => 0], ['UploadPart' => 10, 'GetObject' => 5]);
    $usage = app(R2Usage::class);
    expect($usage->snapshot()['classA']['used'])->toBe(10);

    // A 20 MB upload: start + 3 parts of 8 MB + finish.
    $usage->recordClassA(5);
    $usage->recordClassB();

    $s = $usage->snapshot();
    expect($s['classA']['used'])->toBe(15)->and($s['classB']['used'])->toBe(6);
    Http::assertSentCount(1);
});

test('starting an upload adds its requests, so the next one sees them right away', function () {
    cloudflareReports(['dev' => 0], ['UploadPart' => 90]);
    app()->instance(FileStorage::class, Mockery::mock(FileStorage::class, function ($m) {
        $m->shouldReceive('startUpload')->andReturn('upload-1');
        $m->shouldReceive('partUrl')->andReturn('https://r2.test/part');
    }));
    $class = Classroom::make();
    $this->actingAs($class->student);

    // 90 used + 3 for a small file = 93: fits under 100.
    $this->postJson($class->url('uploads'), ['name' => 'a.pdf', 'size' => 10, 'mime' => 'application/pdf'])->assertCreated();
    expect(app(R2Usage::class)->snapshot()['classA']['used'])->toBe(93);

    // 96 and 99 still fit; the next would make 102.
    $this->postJson($class->url('uploads'), ['name' => 'b.pdf', 'size' => 10, 'mime' => 'application/pdf'])->assertCreated();
    $this->postJson($class->url('uploads'), ['name' => 'c.pdf', 'size' => 10, 'mime' => 'application/pdf'])->assertCreated();
    $this->postJson($class->url('uploads'), ['name' => 'd.pdf', 'size' => 10, 'mime' => 'application/pdf'])->assertStatus(507);
});

test('near a limit Cloudflare is read again within seconds, otherwise every few minutes', function () {
    cloudflareReports(['dev' => 100], []);
    config(['services.cloudflare.cache_seconds' => 300]);
    $usage = app(R2Usage::class);

    $usage->snapshot();
    $this->travel(20)->seconds();
    $usage->snapshot();
    Http::assertSentCount(1);

    cloudflareReports(['dev' => 850], []);
    $usage->snapshot();
    $this->travel(20)->seconds();
    $usage->snapshot();
    Http::assertSentCount(2);
});

test('a batch of files is checked as a whole before any of them starts', function () {
    cloudflareReports(['dev' => 600], []);
    $class = Classroom::make();
    $this->actingAs($class->student);

    // 600 used: two files of 150 fit (900), three do not (1050).
    $this->postJson($class->url('uploads/check'), ['sizes' => [150, 150]])->assertOk();
    $this->postJson($class->url('uploads/check'), ['sizes' => [150, 150, 150]])
        ->assertStatus(507)
        ->assertJson(['message' => __("The system's file storage is full. Contact your system administrator.")]);
});
