<?php

namespace App\Support\Tenancy;

use App\Modules\Institutions\Models\Institution;
use Closure;
use Illuminate\Support\Facades\Context;

/**
 * Job middleware: restores the institution that dispatched the job, read from
 * Laravel Context, which travels with queued jobs.
 */
final class RestoreInstitution
{
    public function handle(object $job, Closure $next): mixed
    {
        $id = Context::get('institution_id');

        if ($id === null) {
            return $next($job);
        }

        $institution = Tenancy::acrossInstitutions(fn () => Institution::query()->find((int) $id));

        if ($institution === null) {
            return $next($job);
        }

        return Tenancy::run($institution, fn () => $next($job));
    }
}
