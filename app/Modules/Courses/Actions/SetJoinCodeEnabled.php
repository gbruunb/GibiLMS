<?php

namespace App\Modules\Courses\Actions;

use App\Modules\Courses\Models\Section;

final class SetJoinCodeEnabled
{
    public function handle(Section $section, bool $enabled): Section
    {
        $section->update(['join_code_enabled' => $enabled]);

        return $section;
    }
}
