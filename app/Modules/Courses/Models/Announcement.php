<?php

namespace App\Modules\Courses\Models;

use App\Models\User;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $institution_id
 * @property int $section_id
 * @property int|null $author_id
 * @property string $kind
 * @property string $body
 * @property CarbonImmutable|null $pinned_at
 * @property CarbonImmutable $created_at
 */
#[Fillable(['section_id', 'author_id', 'kind', 'body', 'pinned_at'])]
class Announcement extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['pinned_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Section, $this>
     */
    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
