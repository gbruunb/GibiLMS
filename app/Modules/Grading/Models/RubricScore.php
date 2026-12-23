<?php

namespace App\Modules\Grading\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $version_id
 * @property int $criterion_id
 * @property string $points
 * @property string|null $comment
 */
#[Fillable(['version_id', 'criterion_id', 'points', 'comment', 'grader_id'])]
class RubricScore extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['points' => 'decimal:2'];
    }
}
