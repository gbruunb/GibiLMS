<?php

namespace App\Modules\Assignments\Actions;

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Events\AssignmentPublished;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Publish one assignment to several sections, each with its own dates (CNT-2).
 * A future publish_at schedules it; the scheduler publishes it on time (CNT-4).
 */
final class PublishToSections
{
    /**
     * @param  list<array{section_id: int, publish_at?: string|null, due_at?: string|null, closes_at?: string|null, draft?: bool}>  $targets
     * @return list<AssignmentSection>
     */
    public function handle(Assignment $assignment, array $targets): array
    {
        return DB::transaction(function () use ($assignment, $targets) {
            $result = [];

            foreach ($targets as $target) {
                $publishAt = isset($target['publish_at']) && $target['publish_at'] ? CarbonImmutable::parse($target['publish_at']) : null;
                $status = match (true) {
                    (bool) ($target['draft'] ?? false) => PublishStatus::Draft,
                    $publishAt !== null && $publishAt->isFuture() => PublishStatus::Scheduled,
                    default => PublishStatus::Published,
                };

                $as = AssignmentSection::query()->firstOrNew([
                    'assignment_id' => $assignment->id,
                    'section_id' => $target['section_id'],
                ]);
                $wasPublished = $as->exists && $as->status === PublishStatus::Published;

                // The form cannot do what "Back to draft" may not (RevertToDraft).
                if ($wasPublished && $status === PublishStatus::Draft && $as->hasStudentWork()) {
                    throw ValidationException::withMessages([
                        'targets' => __('Students have already submitted, so this cannot go back to draft.'),
                    ]);
                }

                $as->fill([
                    'publish_at' => $publishAt,
                    'due_at' => $target['due_at'] ?? null,
                    'closes_at' => $target['closes_at'] ?? null,
                    'status' => $wasPublished && $status !== PublishStatus::Draft ? PublishStatus::Published : $status,
                ])->save();

                if (! $wasPublished && $as->status === PublishStatus::Published) {
                    AssignmentPublished::dispatch($as);
                }

                $result[] = $as;
            }

            return $result;
        });
    }
}
