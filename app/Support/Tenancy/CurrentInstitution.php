<?php

namespace App\Support\Tenancy;

use App\Modules\Institutions\Models\Institution;

/**
 * The institution the current request or job works in. Registered as scoped,
 * so it starts empty for every request and every queued job.
 */
final class CurrentInstitution
{
    private ?Institution $institution = null;

    private int $bypassDepth = 0;

    public function set(?Institution $institution): void
    {
        $this->institution = $institution;
    }

    public function get(): ?Institution
    {
        return $this->institution;
    }

    public function id(): ?int
    {
        return $this->institution?->id;
    }

    public function isBypassed(): bool
    {
        return $this->bypassDepth > 0;
    }

    /**
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public function bypass(callable $callback): mixed
    {
        $this->bypassDepth++;

        try {
            return $callback();
        } finally {
            $this->bypassDepth--;
        }
    }
}
