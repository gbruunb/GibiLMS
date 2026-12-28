<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use DateTimeInterface;

/**
 * Times written into emails and other text sent out of the app: Thai time
 * (Asia/Bangkok), whatever the server's timezone.
 */
final class ThaiTime
{
    public const ZONE = 'Asia/Bangkok';

    /** "31/12/2026 23:59": due dates in emails (FastUNB templates). */
    public static function forEmail(string|DateTimeInterface $at): string
    {
        return self::parse($at)->format('j/n/Y H:i');
    }

    /** "28 ธันวาคม 2026": the date at the top of a daily digest. */
    public static function day(string|DateTimeInterface $at): string
    {
        return self::parse($at)->translatedFormat('j F Y');
    }

    private static function parse(string|DateTimeInterface $at): CarbonImmutable
    {
        return CarbonImmutable::parse($at)->setTimezone(self::ZONE);
    }
}
