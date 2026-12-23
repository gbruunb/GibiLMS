<?php

namespace App\Modules\Assignments\Actions;

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\AssignmentSection;
use Illuminate\Validation\ValidationException;

/**
 * CNT-4: back to draft only while nobody has submitted.
 */
final class RevertToDraft
{
    public function handle(AssignmentSection $as): AssignmentSection
    {
        if ($as->submissions()->whereNotNull('current_version_id')->exists()) {
            throw ValidationException::withMessages([
                'status' => __('Students have already submitted, so this cannot go back to draft.'),
            ]);
        }

        $as->update(['status' => PublishStatus::Draft, 'publish_at' => null]);

        return $as;
    }
}
