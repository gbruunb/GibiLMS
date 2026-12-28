<?php

namespace App\Modules\Assignments\Models;

use App\Models\User;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Courses\Models\Section;
use App\Modules\Submissions\Models\Submission;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Database\Factories\AssignmentSectionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One assignment published to one section, with that section's dates.
 *
 * @property int $id
 * @property int $institution_id
 * @property int $assignment_id
 * @property int $section_id
 * @property CarbonImmutable|null $publish_at
 * @property CarbonImmutable|null $due_at
 * @property CarbonImmutable|null $closes_at
 * @property PublishStatus $status
 * @property-read Assignment $assignment
 * @property-read Section $section
 */
#[Fillable(['assignment_id', 'section_id', 'publish_at', 'due_at', 'closes_at', 'status'])]
#[UseFactory(AssignmentSectionFactory::class)]
class AssignmentSection extends Model
{
    use BelongsToInstitution;

    /** @use HasFactory<AssignmentSectionFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'publish_at' => 'datetime',
            'due_at' => 'datetime',
            'closes_at' => 'datetime',
            'status' => PublishStatus::class,
        ];
    }

    public function isVisibleToStudents(): bool
    {
        return $this->status === PublishStatus::Published;
    }

    public function isClosed(): bool
    {
        return $this->closes_at !== null && $this->closes_at->isPast();
    }

    /**
     * When this student can no longer hand in. A later personal due date
     * (GRD-3: returned for revision) also moves the closing time.
     */
    public function closesAtFor(User $user): ?CarbonImmutable
    {
        if ($this->closes_at === null) {
            return null;
        }

        $personal = $this->submissions()->where('user_id', $user->id)->first()?->due_override_at;

        return $personal !== null && $personal->greaterThan($this->closes_at) ? $personal : $this->closes_at;
    }

    public function isClosedFor(User $user): bool
    {
        return $this->closesAtFor($user)?->isPast() ?? false;
    }

    /** Someone has submitted, or started a quiz: back to draft is off (CNT-4). */
    public function hasStudentWork(): bool
    {
        return $this->submissions()->withWork()->exists();
    }

    /**
     * @return BelongsTo<Assignment, $this>
     */
    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }

    /**
     * @return BelongsTo<Section, $this>
     */
    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    /**
     * @return HasMany<Submission, $this>
     */
    public function submissions(): HasMany
    {
        return $this->hasMany(Submission::class);
    }
}
