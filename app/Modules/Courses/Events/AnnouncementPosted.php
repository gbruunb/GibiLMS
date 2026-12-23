<?php

namespace App\Modules\Courses\Events;

use App\Modules\Courses\Models\Announcement;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

final class AnnouncementPosted implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(public readonly Announcement $announcement) {}
}
