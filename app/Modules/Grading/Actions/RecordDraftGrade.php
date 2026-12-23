<?php

namespace App\Modules\Grading\Actions;

use App\Models\User;
use App\Modules\Grading\Models\Grade;
use App\Modules\Grading\Models\GradeRevision;
use App\Modules\Submissions\Models\Submission;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Draft points are separate from released ones (GRD-2); every change is kept
 * in grade_revisions.
 */
final class RecordDraftGrade
{
    public function handle(Submission $submission, ?string $points, User $grader, string $reason = 'draft'): Grade
    {
        $max = $submission->assignmentSection->assignment->max_points;

        if ($points !== null && ((float) $points < 0 || ($max !== null && (float) $points > (float) $max))) {
            throw ValidationException::withMessages([
                'points' => __('Points must be between 0 and :max.', ['max' => $max ?? '0']),
            ]);
        }

        return DB::transaction(function () use ($submission, $points, $grader, $reason) {
            $grade = Grade::query()->firstOrNew(['submission_id' => $submission->id]);
            $grade->fill(['draft_points' => $points, 'grader_id' => $grader->id])->save();

            GradeRevision::query()->create([
                'grade_id' => $grade->id,
                'draft_points' => $points,
                'released_points' => $grade->released_points,
                'reason' => $reason,
                'actor_id' => $grader->id,
            ]);

            return $grade;
        });
    }
}
