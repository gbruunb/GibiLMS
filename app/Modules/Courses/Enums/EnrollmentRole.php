<?php

namespace App\Modules\Courses\Enums;

enum EnrollmentRole: string
{
    case Instructor = 'instructor';
    case Ta = 'ta';
    case Student = 'student';

    public function isStaff(): bool
    {
        return $this !== self::Student;
    }
}
