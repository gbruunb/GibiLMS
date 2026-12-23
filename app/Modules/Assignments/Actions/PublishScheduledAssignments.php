<?php

namespace App\Modules\Assignments\Actions;

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Events\AssignmentPublished;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Support\Tenancy\Tenancy;

/**
 * Run every minute by the scheduler (backend-design section 15).
 */
final class PublishScheduledAssignments
{
    public function handle(): int
    {
        $due = Tenancy::acrossInstitutions(fn () => AssignmentSection::query()
            ->where('status', PublishStatus::Scheduled->value)
            ->where('publish_at', '<=', now())
            ->get());

        foreach ($due as $as) {
            Tenancy::run($as->institution_id, function () use ($as) {
                $as->update(['status' => PublishStatus::Published]);
                AssignmentPublished::dispatch($as);
            });
        }

        return $due->count();
    }
}
