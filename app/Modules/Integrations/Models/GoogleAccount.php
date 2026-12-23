<?php

namespace App\Modules\Integrations\Models;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Not tenant scoped: a Google account belongs to the person, not an institution.
 *
 * @property int $id
 * @property int $user_id
 * @property string $google_sub
 * @property string $email
 * @property string|null $refresh_token
 * @property list<string> $scopes
 * @property CarbonImmutable|null $drive_connected_at
 * @property CarbonImmutable|null $revoked_at
 */
#[Fillable(['user_id', 'google_sub', 'email', 'refresh_token', 'scopes', 'drive_connected_at', 'revoked_at'])]
#[Hidden(['refresh_token'])]
class GoogleAccount extends Model
{
    protected function casts(): array
    {
        return [
            'refresh_token' => 'encrypted',
            'scopes' => 'array',
            'drive_connected_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    /** Drive access granted and not revoked. */
    public function hasDrive(): bool
    {
        return $this->refresh_token !== null && $this->revoked_at === null && in_array('https://www.googleapis.com/auth/drive.file', $this->scopes ?? [], true);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
