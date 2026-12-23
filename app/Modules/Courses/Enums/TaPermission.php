<?php

namespace App\Modules\Courses\Enums;

/** Extra rights an instructor can grant a TA, stored in enrollments.permissions. */
enum TaPermission: string
{
    case ManageContent = 'manage_content';
    case ReleaseGrades = 'release_grades';
    case Excuse = 'excuse';
}
