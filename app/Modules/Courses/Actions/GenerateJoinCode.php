<?php

namespace App\Modules\Courses\Actions;

use App\Modules\Courses\Models\Section;
use App\Support\Tenancy\Tenancy;

/**
 * 8 characters without look-alikes (0/O, 1/I/L), unique across all institutions
 * because /join/{code} is used before the institution is known.
 */
final class GenerateJoinCode
{
    private const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    public function handle(): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 8; $i++) {
                $code .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
            }
        } while (Tenancy::acrossInstitutions(fn () => Section::query()->where('join_code', $code)->exists()));

        return $code;
    }
}
