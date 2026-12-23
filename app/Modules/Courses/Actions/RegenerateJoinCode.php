<?php

namespace App\Modules\Courses\Actions;

use App\Modules\Courses\Models\Section;

/** The old code stops working at once. */
final class RegenerateJoinCode
{
    public function __construct(private GenerateJoinCode $codes) {}

    public function handle(Section $section): Section
    {
        $section->update(['join_code' => $this->codes->handle()]);

        return $section;
    }
}
