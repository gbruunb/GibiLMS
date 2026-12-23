<?php

namespace App\Modules\Courses\Actions;

use App\Modules\Courses\Models\Enrollment;

/** Keeps the row (and the student's work) and marks it removed. */
final class RemoveEnrollment
{
    public function handle(Enrollment $enrollment): void
    {
        $enrollment->update(['status' => 'removed']);
    }
}
