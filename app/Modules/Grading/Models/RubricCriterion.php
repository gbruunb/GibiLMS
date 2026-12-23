<?php

namespace App\Modules\Grading\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $rubric_id
 * @property string $title
 * @property string|null $description
 * @property string $points
 * @property list<array{label: string, points: string|float, description?: string}> $levels
 * @property int $position
 */
#[Table('rubric_criteria')]
#[Fillable(['rubric_id', 'title', 'description', 'points', 'levels', 'position'])]
class RubricCriterion extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['points' => 'decimal:2', 'levels' => 'array'];
    }

    /**
     * @return BelongsTo<Rubric, $this>
     */
    public function rubric(): BelongsTo
    {
        return $this->belongsTo(Rubric::class);
    }

    /**
     * @return HasMany<RubricScore, $this>
     */
    public function scores(): HasMany
    {
        return $this->hasMany(RubricScore::class, 'criterion_id');
    }
}
