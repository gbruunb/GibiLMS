<?php

namespace App\Modules\Grading\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $course_id
 * @property string $name
 * @property string $weight
 * @property int $drop_lowest
 * @property int $position
 */
#[Fillable(['course_id', 'name', 'weight', 'drop_lowest', 'position'])]
class GradeCategory extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['weight' => 'decimal:2'];
    }
}
