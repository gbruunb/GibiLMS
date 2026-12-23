<?php

namespace App\Modules\Grading\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $assignment_id
 * @property string|null $title
 */
#[Fillable(['assignment_id', 'title'])]
class Rubric extends Model
{
    use BelongsToInstitution;

    /**
     * @return HasMany<RubricCriterion, $this>
     */
    public function criteria(): HasMany
    {
        return $this->hasMany(RubricCriterion::class)->orderBy('position');
    }
}
