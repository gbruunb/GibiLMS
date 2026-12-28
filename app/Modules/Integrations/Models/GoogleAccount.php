<?php

namespace App\Modules\Integrations\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Not tenant scoped: a Google account belongs to the person, not an institution.
 *
 * @property int $id
 * @property int $user_id
 * @property string $google_sub
 * @property string $email
 */
#[Fillable(['user_id', 'google_sub', 'email'])]
class GoogleAccount extends Model
{
    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
