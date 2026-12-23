<?php

namespace App\Support\Tenancy;

use App\Modules\Institutions\Models\Institution;
use Illuminate\Support\Facades\Context;

/**
 * Entry points for working inside or across institutions (docs/backend-design.md section 4).
 */
final class Tenancy
{
    public static function current(): CurrentInstitution
    {
        return app(CurrentInstitution::class);
    }

    public static function id(): ?int
    {
        return self::current()->id();
    }

    /**
     * Make $institution the current one for the rest of the request or job,
     * and stamp it on logs and queued jobs.
     */
    public static function set(Institution $institution): void
    {
        self::current()->set($institution);
        Context::add('institution_id', $institution->id);
    }

    /**
     * Run $callback inside one institution, then restore the previous one.
     * For seeders, commands and tests.
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public static function run(Institution|int $institution, callable $callback): mixed
    {
        $holder = self::current();
        $previous = $holder->get();
        $institution = $institution instanceof Institution
            ? $institution
            : self::acrossInstitutions(fn () => Institution::query()->findOrFail($institution));

        $holder->set($institution);

        try {
            return $callback();
        } finally {
            $holder->set($previous);
        }
    }

    /**
     * Query across institutions on purpose. Only for queries that filter by the
     * user's own memberships (my work, search) and for platform admin work.
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public static function acrossInstitutions(callable $callback): mixed
    {
        return self::current()->bypass($callback);
    }
}
