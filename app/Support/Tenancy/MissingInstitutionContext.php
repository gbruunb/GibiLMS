<?php

namespace App\Support\Tenancy;

use LogicException;

/**
 * Thrown when institution data is queried with no institution chosen. Failing
 * loudly beats silently returning every institution's rows.
 */
final class MissingInstitutionContext extends LogicException
{
    public static function forModel(string $model): self
    {
        return new self("No institution is set while querying [{$model}]. Use Tenancy::run() or Tenancy::acrossInstitutions().");
    }

    public static function mismatch(string $model, int $expected, int $given): self
    {
        return new self("[{$model}] belongs to institution {$given}, but the current institution is {$expected}.");
    }
}
