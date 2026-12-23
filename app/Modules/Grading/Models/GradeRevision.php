<?php

namespace App\Modules\Grading\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Append-only history of grade changes.
 *
 * @property int $id
 * @property int $grade_id
 * @property string|null $draft_points
 * @property string|null $released_points
 * @property string $reason
 * @property int|null $actor_id
 */
#[Fillable(['grade_id', 'draft_points', 'released_points', 'reason', 'actor_id'])]
class GradeRevision extends Model
{
    use BelongsToInstitution;

    public const UPDATED_AT = null;
}
