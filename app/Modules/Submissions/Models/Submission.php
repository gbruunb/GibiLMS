<?php

namespace App\Modules\Submissions\Models;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Comment;
use App\Modules\Grading\Models\Grade;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Database\Factories\SubmissionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use LogicException;

/**
 * `state` changes only through SubmissionStateMachine (docs/backend-design.md section 7).
 *
 * @property int $id
 * @property int $institution_id
 * @property int $assignment_section_id
 * @property int $user_id
 * @property SubmissionState $state
 * @property SubmissionState|null $excused_from_state
 * @property int|null $current_version_id
 * @property CarbonImmutable|null $due_override_at
 * @property-read AssignmentSection $assignmentSection
 * @property-read User $user
 * @property-read SubmissionVersion|null $currentVersion
 * @property-read Grade|null $grade
 */
#[Fillable(['assignment_section_id', 'user_id', 'current_version_id', 'due_override_at'])]
#[UseFactory(SubmissionFactory::class)]
class Submission extends Model
{
    use BelongsToInstitution;

    /** @use HasFactory<SubmissionFactory> */
    use HasFactory;

    protected $attributes = ['state' => 'not_submitted'];

    protected static function booted(): void
    {
        static::updating(function (Submission $submission): void {
            if (($submission->isDirty('state') || $submission->isDirty('excused_from_state'))
                && ! SubmissionStateMachine::isApplying()) {
                throw new LogicException('Submission state can only change through SubmissionStateMachine.');
            }
        });
    }

    protected function casts(): array
    {
        return [
            'state' => SubmissionState::class,
            'excused_from_state' => SubmissionState::class,
            'due_override_at' => 'datetime',
        ];
    }

    public function effectiveDueAt(): ?CarbonImmutable
    {
        return $this->due_override_at ?? $this->assignmentSection->due_at;
    }

    public function isMissing(?CarbonImmutable $now = null): bool
    {
        $due = $this->effectiveDueAt();

        return $this->state === SubmissionState::NotSubmitted
            && $due !== null
            && $due->lessThan($now ?? CarbonImmutable::now());
    }

    public function isLate(): bool
    {
        $due = $this->effectiveDueAt();
        $submittedAt = $this->currentVersion?->submitted_at;

        return $due !== null && $submittedAt !== null && $submittedAt->greaterThan($due);
    }

    /**
     * Handed in, or a quiz attempt started (quizzes have attempts, not versions).
     *
     * @param  Builder<Submission>  $query
     */
    #[Scope]
    protected function withWork(Builder $query): void
    {
        $query->where(fn (Builder $q) => $q->whereNotNull('current_version_id')
            ->orWhereExists(fn ($a) => $a->from('quiz_attempts')->whereColumn('quiz_attempts.submission_id', 'submissions.id')));
    }

    /**
     * @return BelongsTo<AssignmentSection, $this>
     */
    public function assignmentSection(): BelongsTo
    {
        return $this->belongsTo(AssignmentSection::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return HasMany<SubmissionVersion, $this>
     */
    public function versions(): HasMany
    {
        return $this->hasMany(SubmissionVersion::class)->orderByDesc('number');
    }

    /**
     * @return BelongsTo<SubmissionVersion, $this>
     */
    public function currentVersion(): BelongsTo
    {
        return $this->belongsTo(SubmissionVersion::class, 'current_version_id');
    }

    /**
     * @return HasMany<SubmissionEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(SubmissionEvent::class)->orderByDesc('id');
    }

    /**
     * @return HasOne<Grade, $this>
     */
    public function grade(): HasOne
    {
        return $this->hasOne(Grade::class);
    }

    /**
     * @return MorphMany<Comment, $this>
     */
    public function comments(): MorphMany
    {
        return $this->morphMany(Comment::class, 'commentable')->orderBy('id');
    }
}
