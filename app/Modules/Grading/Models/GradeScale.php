<?php

namespace App\Modules\Grading\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $course_id
 * @property string $letter
 * @property string $min_percent
 */
#[Fillable(['course_id', 'letter', 'min_percent'])]
class GradeScale extends Model
{
    use BelongsToInstitution;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['min_percent' => 'decimal:2'];
    }
}
