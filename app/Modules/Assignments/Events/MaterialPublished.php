<?php

namespace App\Modules\Assignments\Events;

use App\Modules\Assignments\Models\Material;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** A material became visible to students (first publish, or published again from draft). */
final class MaterialPublished implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(public readonly Material $material) {}
}
