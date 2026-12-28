<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Models\File;
use App\Support\Tenancy\Tenancy;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * How much of R2's free tier this Cloudflare account has used this month,
 * and whether one more upload or download would pass it. We never pay for
 * storage, so reaching the free tier counts as full.
 *
 * Cloudflare's analytics lag behind real use and are not billing data, so:
 * - storage is the larger of Cloudflare's figure and the sizes in our files
 *   table (which moves the moment an upload starts);
 * - requests are Cloudflare's count plus the requests this app itself caused
 *   in the last few minutes (counted here, per minute), which may count a
 *   little twice but never too little;
 * - near a limit the figure is read again every few seconds instead of
 *   every few minutes.
 * Without an API token only the storage limit applies, from our own sizes.
 */
final class R2Usage
{
    /** Pricing page lists; everything else (deletes, aborts) is free. */
    private const CLASS_A = ['ListBuckets', 'PutBucket', 'ListObjects', 'PutObject', 'CopyObject', 'CompleteMultipartUpload', 'CreateMultipartUpload', 'LifecycleStorageTierTransition', 'ListMultipartUploads', 'UploadPart', 'UploadPartCopy', 'ListParts', 'PutBucketEncryption', 'PutBucketCors', 'PutBucketLifecycleConfiguration'];

    private const CLASS_B = ['HeadBucket', 'HeadObject', 'GetObject', 'UsageSummary', 'GetBucketEncryption', 'GetBucketLocation', 'GetBucketCors', 'GetBucketLifecycleConfiguration'];

    private const CACHE_KEY = 'r2-usage';

    /** Minutes of our own requests added on top of Cloudflare's lagging count. */
    private const LAG_MINUTES = 15;

    /** Near a limit, read Cloudflare again after this many seconds. */
    private const NEAR_REFRESH_SECONDS = 15;

    /** "Near" starts at this share of a limit. */
    private const NEAR_PERCENT = 80;

    /**
     * @return array{configured: bool, ok: bool, error: string|null, measuredAt: string|null, resetsAt: string, stopAtPercent: float, storage: array{used: int, limit: int, cloudflare: int|null, files: int}, classA: array{used: int|null, limit: int}, classB: array{used: int|null, limit: int}}
     */
    public function snapshot(bool $fresh = false): array
    {
        $remote = $this->remote($fresh);
        $files = $this->filesBytes();
        $free = (array) config('services.cloudflare.free');
        $classA = $remote['classA'] === null ? null : $remote['classA'] + $this->recent('a');
        $classB = $remote['classB'] === null ? null : $remote['classB'] + $this->recent('b');

        return [
            'configured' => $this->configured(),
            'ok' => $remote['ok'],
            'error' => $remote['error'],
            'measuredAt' => $remote['measuredAt'],
            'resetsAt' => CarbonImmutable::now('UTC')->startOfMonth()->addMonth()->toIso8601String(),
            'stopAtPercent' => 100 - (float) config('services.cloudflare.reserve_percent'),
            'storage' => [
                'used' => max($remote['storage'] ?? 0, $files),
                'limit' => (int) $free['storage_bytes'],
                'cloudflare' => $remote['storage'],
                'files' => $files,
            ],
            'classA' => ['used' => $classA, 'limit' => (int) $free['class_a']],
            'classB' => ['used' => $classB, 'limit' => (int) $free['class_b']],
        ];
    }

    /** Requests this app is about to cause, counted before Cloudflare sees them. */
    public function recordClassA(int $requests): void
    {
        $this->record('a', $requests);
    }

    public function recordClassB(int $requests = 1): void
    {
        $this->record('b', $requests);
    }

    private function record(string $class, int $requests): void
    {
        $key = 'r2-ops:'.$class.':'.now()->format('YmdHi');
        // Kept a little longer than the window it is read in.
        Cache::add($key, 0, now()->addMinutes(self::LAG_MINUTES + 5));
        Cache::increment($key, $requests);
    }

    private function recent(string $class): int
    {
        $total = 0;

        for ($i = 0; $i < self::LAG_MINUTES; $i++) {
            $total += (int) Cache::get('r2-ops:'.$class.':'.now()->subMinutes($i)->format('YmdHi'), 0);
        }

        return $total;
    }

    /**
     * Cloudflare's figures: from the cache for a few minutes normally, every
     * few seconds near a limit. One request at a time asks Cloudflare; the
     * others use the last figures meanwhile.
     *
     * @return array{ok: bool, error: string|null, measuredAt: string|null, storage: int|null, classA: int|null, classB: int|null, fetchedAt?: int}
     */
    private function remote(bool $fresh): array
    {
        /** @var array{ok: bool, error: string|null, measuredAt: string|null, storage: int|null, classA: int|null, classB: int|null, fetchedAt?: int}|null $cached */
        $cached = Cache::get(self::CACHE_KEY);
        $age = $cached === null ? PHP_INT_MAX : now()->getTimestamp() - (int) ($cached['fetchedAt'] ?? 0);
        $maxAge = $cached !== null && $this->near($cached) ? self::NEAR_REFRESH_SECONDS : (int) config('services.cloudflare.cache_seconds');

        if (! $fresh && $age < $maxAge) {
            return $cached;
        }

        $lock = Cache::lock(self::CACHE_KEY.':fetch', 15);

        if (! $lock->get()) {
            return $cached ?? $this->fetch();
        }

        try {
            $remote = [...$this->fetch(), 'fetchedAt' => now()->getTimestamp()];
            // Kept long enough to serve while a later fetch is under way.
            Cache::put(self::CACHE_KEY, $remote, now()->addHour());

            return $remote;
        } finally {
            $lock->release();
        }
    }

    /**
     * @param  array{storage: int|null, classA: int|null, classB: int|null}  $remote
     */
    private function near(array $remote): bool
    {
        $free = (array) config('services.cloudflare.free');
        $share = max(
            max($remote['storage'] ?? 0, $this->filesBytes()) / max(1, (int) $free['storage_bytes']),
            ($remote['classA'] ?? 0) / max(1, (int) $free['class_a']),
            ($remote['classB'] ?? 0) / max(1, (int) $free['class_b']),
        );

        return $share * 100 >= self::NEAR_PERCENT;
    }

    /**
     * Why a new upload must not start, or null when there is room. An upload
     * costs one Class A request per part plus starting and finishing it.
     */
    public function uploadBlocked(int $bytes, int $parts): ?string
    {
        $s = $this->snapshot();

        if ($this->over($s['storage']['used'] + $bytes, $s['storage']['limit'])) {
            return 'storage';
        }

        if ($s['classA']['used'] !== null && $this->over($s['classA']['used'] + $parts + 2, $s['classA']['limit'])) {
            return 'class_a';
        }

        return null;
    }

    /** Downloads are Class B requests: stop them at the free tier too. */
    public function downloadBlocked(): bool
    {
        $s = $this->snapshot();

        return $s['classB']['used'] !== null && $this->over($s['classB']['used'] + 1, $s['classB']['limit']);
    }

    private function over(int $used, int $limit): bool
    {
        return self::passes($used, $limit, (float) config('services.cloudflare.reserve_percent'));
    }

    /** True once $used is past the limit minus the reserve kept for lagging figures. */
    public static function passes(int $used, int $limit, float $reservePercent): bool
    {
        return $used > $limit * (100 - $reservePercent) / 100;
    }

    /**
     * Storage of the whole account: the newest reading of each bucket, added
     * up. Rows come newest first, as the query orders them.
     *
     * @param  array<int, mixed>  $rows  r2StorageAdaptiveGroups
     */
    public static function storageFromRows(array $rows): int
    {
        $latest = [];

        foreach ($rows as $row) {
            $bucket = (string) ($row['dimensions']['bucketName'] ?? '');
            $latest[$bucket] ??= (int) ($row['max']['payloadSize'] ?? 0) + (int) ($row['max']['metadataSize'] ?? 0);
        }

        return array_sum($latest);
    }

    /**
     * Requests this month by pricing class; free ones (deletes, aborts) count in neither.
     *
     * @param  array<int, mixed>  $rows  r2OperationsAdaptiveGroups
     * @return array{0: int, 1: int} Class A, Class B
     */
    public static function requestsFromRows(array $rows): array
    {
        $classA = 0;
        $classB = 0;

        foreach ($rows as $row) {
            $action = (string) ($row['dimensions']['actionType'] ?? '');
            $requests = (int) ($row['sum']['requests'] ?? 0);
            $classA += in_array($action, self::CLASS_A, true) ? $requests : 0;
            $classB += in_array($action, self::CLASS_B, true) ? $requests : 0;
        }

        return [$classA, $classB];
    }

    private function configured(): bool
    {
        return filled(config('services.cloudflare.account_id')) && filled(config('services.cloudflare.api_token'));
    }

    /** Ready files plus uploads still in progress from the last day. */
    private function filesBytes(): int
    {
        return (int) Tenancy::acrossInstitutions(fn () => File::query()
            ->where(fn ($q) => $q->where('status', 'ready')
                ->orWhere(fn ($q) => $q->where('status', 'pending')->where('created_at', '>', now()->subDay())))
            ->sum('size'));
    }

    /**
     * @return array{ok: bool, error: string|null, measuredAt: string|null, storage: int|null, classA: int|null, classB: int|null}
     */
    private function fetch(): array
    {
        $none = ['ok' => false, 'error' => null, 'measuredAt' => null, 'storage' => null, 'classA' => null, 'classB' => null];

        if (! $this->configured()) {
            return $none;
        }

        $now = CarbonImmutable::now('UTC');
        // The free tier is per account and per calendar month (UTC).
        $query = <<<'GRAPHQL'
            query R2Usage($accountTag: string!, $monthStart: Time, $now: Time, $storageSince: Time) {
                viewer {
                    accounts(filter: { accountTag: $accountTag }) {
                        storage: r2StorageAdaptiveGroups(
                            limit: 10000
                            filter: { datetime_geq: $storageSince, datetime_leq: $now }
                            orderBy: [datetime_DESC]
                        ) {
                            max { payloadSize metadataSize }
                            dimensions { datetime bucketName }
                        }
                        operations: r2OperationsAdaptiveGroups(
                            limit: 10000
                            filter: { datetime_geq: $monthStart, datetime_leq: $now }
                        ) {
                            sum { requests }
                            dimensions { actionType }
                        }
                    }
                }
            }
            GRAPHQL;

        try {
            $response = Http::withToken((string) config('services.cloudflare.api_token'))
                ->timeout(10)
                ->post('https://api.cloudflare.com/client/v4/graphql', [
                    'query' => $query,
                    'variables' => [
                        'accountTag' => config('services.cloudflare.account_id'),
                        'monthStart' => $now->startOfMonth()->toIso8601ZuluString(),
                        'now' => $now->toIso8601ZuluString(),
                        'storageSince' => $now->subDays(2)->toIso8601ZuluString(),
                    ],
                ]);

            $errors = $response->json('errors');

            if (! $response->successful() || ! empty($errors)) {
                $message = is_array($errors) && isset($errors[0]['message']) ? (string) $errors[0]['message'] : 'HTTP '.$response->status();
                Log::warning('R2 usage could not be read.', ['reason' => $message]);

                return [...$none, 'error' => $message];
            }

            /** @var array<string, mixed> $account */
            $account = $response->json('data.viewer.accounts.0') ?? [];

            [$classA, $classB] = self::requestsFromRows((array) ($account['operations'] ?? []));

            return [
                'ok' => true,
                'error' => null,
                'measuredAt' => $now->toIso8601String(),
                'storage' => self::storageFromRows((array) ($account['storage'] ?? [])),
                'classA' => $classA,
                'classB' => $classB,
            ];
        } catch (Throwable $e) {
            Log::warning('R2 usage could not be read.', ['reason' => $e->getMessage()]);

            return [...$none, 'error' => $e->getMessage()];
        }
    }
}
