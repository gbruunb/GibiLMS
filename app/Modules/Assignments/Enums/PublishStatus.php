<?php

namespace App\Modules\Assignments\Enums;

enum PublishStatus: string
{
    case Draft = 'draft';
    case Scheduled = 'scheduled';
    case Published = 'published';
}
