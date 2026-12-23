<?php

namespace App\Modules\Submissions\Enums;

enum SubmissionState: string
{
    case NotSubmitted = 'not_submitted';
    case Submitted = 'submitted';
    case Graded = 'graded';
    case Returned = 'returned';
    case Excused = 'excused';
}
