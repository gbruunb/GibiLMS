<?php

namespace App\Modules\Integrations\Events;

use App\Modules\Integrations\Models\File;
use Illuminate\Foundation\Events\Dispatchable;

final class SnapshotFailed
{
    use Dispatchable;

    public function __construct(public readonly File $file) {}
}
