<?php

use App\Modules\Integrations\Services\R2Usage;

test('the limit is reached at the limit minus the reserve, not at the limit', function () {
    // 5% reserve on 1,000: stop above 950.
    expect(R2Usage::passes(950, 1000, 5))->toBeFalse()
        ->and(R2Usage::passes(951, 1000, 5))->toBeTrue()
        // No reserve: stop only above the limit itself.
        ->and(R2Usage::passes(1000, 1000, 0))->toBeFalse()
        ->and(R2Usage::passes(1001, 1000, 0))->toBeTrue();
});

test('storage adds the newest reading of each bucket and ignores older ones', function () {
    $rows = [
        ['max' => ['payloadSize' => 300, 'metadataSize' => 10], 'dimensions' => ['bucketName' => 'dev']],
        ['max' => ['payloadSize' => 200, 'metadataSize' => 0], 'dimensions' => ['bucketName' => 'prod']],
        // Older readings, after the newest ones.
        ['max' => ['payloadSize' => 999, 'metadataSize' => 0], 'dimensions' => ['bucketName' => 'dev']],
        ['max' => ['payloadSize' => 999, 'metadataSize' => 0], 'dimensions' => ['bucketName' => 'prod']],
    ];

    expect(R2Usage::storageFromRows($rows))->toBe(510)
        ->and(R2Usage::storageFromRows([]))->toBe(0);
});

test('requests split into Class A and Class B, and free ones count in neither', function () {
    $row = fn (string $action, int $n) => ['sum' => ['requests' => $n], 'dimensions' => ['actionType' => $action]];

    [$a, $b] = R2Usage::requestsFromRows([
        $row('PutObject', 2), $row('CreateMultipartUpload', 1), $row('UploadPart', 5), $row('CompleteMultipartUpload', 1), $row('ListParts', 3),
        $row('GetObject', 40), $row('HeadObject', 2),
        $row('DeleteObject', 100), $row('AbortMultipartUpload', 7), $row('SomethingNew', 9),
    ]);

    expect($a)->toBe(12)->and($b)->toBe(42);
});

test('rows with missing fields count as nothing instead of failing', function () {
    expect(R2Usage::storageFromRows([['dimensions' => ['bucketName' => 'x']]]))->toBe(0)
        ->and(R2Usage::requestsFromRows([['dimensions' => []], []]))->toBe([0, 0]);
});
