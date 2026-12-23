<?php

namespace App\Modules\Institutions\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $institution_id
 * @property string $name
 * @property CarbonImmutable $starts_on
 * @property CarbonImmutable $ends_on
 */
#[Fillable(['name', 'starts_on', 'ends_on'])]
class Term extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['starts_on' => 'date', 'ends_on' => 'date'];
    }
}
