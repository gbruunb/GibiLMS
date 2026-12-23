<?php

namespace App\Modules\Submissions\Models;

use App\Modules\Grading\Models\RubricScore;
use App\Modules\Integrations\Models\Attachment;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;

/**
 * Append-only: one row per submit (SUB-4).
 *
 * @property int $id
 * @property int $institution_id
 * @property int $submission_id
 * @property int $number
 * @property CarbonImmutable $submitted_at
 * @property string|null $text_body
 * @property string $receipt_code
 * @property-read Submission $submission
 */
#[Fillable(['submission_id', 'number', 'submitted_at', 'text_body', 'receipt_code'])]
class SubmissionVersion extends Model
{
    use BelongsToInstitution;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return ['submitted_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Submission, $this>
     */
    public function submission(): BelongsTo
    {
        return $this->belongsTo(Submission::class);
    }

    /**
     * @return MorphMany<Attachment, $this>
     */
    public function attachments(): MorphMany
    {
        return $this->morphMany(Attachment::class, 'attachable')->orderBy('position');
    }

    /**
     * @return HasMany<RubricScore, $this>
     */
    public function rubricScores(): HasMany
    {
        return $this->hasMany(RubricScore::class, 'version_id');
    }
}
