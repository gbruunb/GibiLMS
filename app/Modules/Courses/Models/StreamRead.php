<?php

namespace App\Modules\Courses\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $announcement_id
 * @property int $user_id
 * @property CarbonImmutable|null $seen_at
 * @property CarbonImmutable|null $replies_read_at
 */
#[Fillable(['announcement_id', 'user_id', 'seen_at', 'replies_read_at'])]
class StreamRead extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['seen_at' => 'datetime', 'replies_read_at' => 'datetime'];
    }
}
