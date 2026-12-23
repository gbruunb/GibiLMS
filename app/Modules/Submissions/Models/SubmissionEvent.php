<?php

namespace App\Modules\Submissions\Models;

use App\Models\User;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Append-only timeline entry (P1).
 *
 * @property int $id
 * @property int $submission_id
 * @property int|null $actor_id
 * @property Transition $transition
 * @property SubmissionState $from_state
 * @property SubmissionState $to_state
 * @property string|null $reason
 * @property array<string, mixed> $meta
 * @property CarbonImmutable $created_at
 * @property-read User|null $actor
 */
#[Fillable(['submission_id', 'actor_id', 'transition', 'from_state', 'to_state', 'reason', 'meta'])]
class SubmissionEvent extends Model
{
    use BelongsToInstitution;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'transition' => Transition::class,
            'from_state' => SubmissionState::class,
            'to_state' => SubmissionState::class,
            'meta' => 'array',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
