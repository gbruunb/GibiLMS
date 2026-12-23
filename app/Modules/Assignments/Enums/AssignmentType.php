<?php

namespace App\Modules\Assignments\Enums;

enum AssignmentType: string
{
    case Assignment = 'assignment';
    case Quiz = 'quiz';
}
