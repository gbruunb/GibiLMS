<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Submissions\Models\Submission;

/**
 * Submission rows are created on first use, so publishing to a big section
 * stays cheap; queries treat a missing row as not submitted.
 */
final class EnsureSubmission
{
    public function handle(AssignmentSection $as, User $student): Submission
    {
        return Submission::query()->firstOrCreate([
            'assignment_section_id' => $as->id,
            'user_id' => $student->id,
        ]);
    }
}
