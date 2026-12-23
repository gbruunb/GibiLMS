<?php

namespace App\Modules\Courses\Models;

use App\Models\User;
use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Public comments sit on an assignment section; private ones on a submission (COM-1).
 *
 * @property int $id
 * @property int $institution_id
 * @property int|null $author_id
 * @property string $visibility
 * @property string $body
 * @property CarbonImmutable $created_at
 * @property-read User|null $author
 */
#[Fillable(['commentable_type', 'commentable_id', 'author_id', 'visibility', 'body'])]
class Comment extends Model
{
    use BelongsToInstitution;

    /**
     * @return MorphTo<Model, $this>
     */
    public function commentable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
