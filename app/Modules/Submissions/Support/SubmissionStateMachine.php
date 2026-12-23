<?php

namespace App\Modules\Submissions\Support;

use App\Models\User;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Events\SubmissionStateChanged;
use App\Modules\Submissions\Exceptions\InvalidSubmissionTransition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Models\SubmissionEvent;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

/**
 * The only code that writes submissions.state (docs/backend-design.md section 7).
 * Each change locks the row, checks the transition, writes the timeline event in
 * the same transaction, and announces it after commit.
 */
final class SubmissionStateMachine
{
    private static int $applying = 0;

    public static function isApplying(): bool
    {
        return self::$applying > 0;
    }

    /**
     * @param  array<string, mixed>  $meta
     * @param  (callable(Submission): void)|null  $alongside  Extra writes that must commit with the change.
     */
    public function apply(
        Submission $submission,
        Transition $transition,
        ?User $actor,
        ?string $reason = null,
        array $meta = [],
        ?callable $alongside = null,
    ): Submission {
        if ($transition->requiresReason() && trim((string) $reason) === '') {
            throw new InvalidArgumentException('A reason is required to '.$transition->value.'.');
        }

        return DB::transaction(function () use ($submission, $transition, $actor, $reason, $meta, $alongside) {
            /** @var Submission $locked */
            $locked = Submission::query()->lockForUpdate()->findOrFail($submission->id);
            $from = $locked->state;

            if (! $transition->allowsFrom($from)) {
                throw new InvalidSubmissionTransition($transition, $from);
            }

            $to = $transition->to() ?? $locked->excused_from_state ?? SubmissionState::NotSubmitted;

            self::$applying++;

            try {
                $locked->state = $to;
                $locked->excused_from_state = $transition === Transition::Excuse ? $from : null;

                if ($alongside !== null) {
                    $alongside($locked);
                }

                $locked->save();
            } finally {
                self::$applying--;
            }

            SubmissionEvent::query()->create([
                'institution_id' => $locked->institution_id,
                'submission_id' => $locked->id,
                'actor_id' => $actor?->id,
                'transition' => $transition,
                'from_state' => $from,
                'to_state' => $to,
                'reason' => $reason,
                'meta' => $meta,
            ]);

            SubmissionStateChanged::dispatch($locked, $transition, $from, $to, $actor?->id);

            $submission->setRawAttributes($locked->getAttributes(), true);

            return $locked;
        });
    }
}
