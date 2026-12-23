<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Integrations\Models\GoogleAccount;
use App\Support\Audit\AuditLogger;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

/**
 * Stores Drive access (drive.file, offline) after the separate consent step
 * (spec: Google consent apart from sign-up). The Google account must be the
 * one already linked, so files never come from the wrong account (P5).
 */
final class ConnectGoogleDrive
{
    public function __construct(private AuditLogger $audit) {}

    /**
     * @param  list<string>  $scopes
     */
    public function handle(User $user, string $sub, string $email, ?string $refreshToken, array $scopes): GoogleAccount
    {
        $account = $user->googleAccount;

        if ($account !== null && $account->google_sub !== $sub) {
            throw ValidationException::withMessages(['google' => __('You chose :chosen, but this account is linked to :linked. Choose :linked in the Google window, or disconnect Google first.', ['chosen' => $email, 'linked' => $account->email])]);
        }

        if (GoogleAccount::query()->where('google_sub', $sub)->where('user_id', '!=', $user->id)->exists()) {
            throw ValidationException::withMessages(['google' => __('This Google account is already connected to another user.')]);
        }

        if (! in_array('https://www.googleapis.com/auth/drive.file', $scopes, true)) {
            throw ValidationException::withMessages(['google' => __('Drive access was not granted. Tick the Google Drive box in the Google window and try again.')]);
        }

        $account ??= new GoogleAccount(['user_id' => $user->id, 'google_sub' => $sub]);
        $account->fill([
            'email' => $email,
            // Google sends a refresh token only on first consent; keep the old one otherwise.
            'refresh_token' => $refreshToken ?? $account->refresh_token,
            'scopes' => $scopes,
            'drive_connected_at' => now(),
            'revoked_at' => null,
        ])->save();

        Cache::forget("google:token:{$account->id}");
        $this->audit->record('google_drive_connected', $user, ['google_email' => $email], actor: $user);

        return $account;
    }
}
