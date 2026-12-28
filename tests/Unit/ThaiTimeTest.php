<?php

use App\Support\ThaiTime;
use Tests\TestCase;

// Boots Laravel for the translated month names, without a database.
uses(TestCase::class);

test('email times are in Thai time whatever the input zone', function () {
    // 17:00 UTC is midnight in Bangkok: the next day.
    expect(ThaiTime::forEmail('2026-12-31T17:00:00Z'))->toBe('1/1/2027 00:00')
        ->and(ThaiTime::forEmail('2026-12-31T23:59:00+07:00'))->toBe('31/12/2026 23:59')
        ->and(ThaiTime::forEmail(new DateTimeImmutable('2026-06-01 02:30', new DateTimeZone('UTC'))))->toBe('1/6/2026 09:30');
});

test('the digest date names the Thai day, in the app language', function () {
    app()->setLocale('th');

    expect(ThaiTime::day('2026-12-27T18:00:00Z'))->toBe('28 ธันวาคม 2026');
});
