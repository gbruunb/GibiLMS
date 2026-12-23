<?php

namespace App\Support\Auth;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Ends every session of the user except the current one, and rotates the
 * remember token so "remember me" cookies elsewhere stop working
 * (backend-design section 10).
 */
final class LogoutOtherDevices
{
    public function handle(User $user, ?string $currentSessionId): int
    {
        $user->forceFill(['remember_token' => Str::random(60)])->saveQuietly();

        return DB::table('sessions')
            ->where('user_id', $user->id)
            ->when($currentSessionId, fn ($q) => $q->where('id', '!=', $currentSessionId))
            ->delete();
    }
}
