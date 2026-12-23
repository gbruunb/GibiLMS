<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Integrations\Models\GoogleAccount;
use App\Support\Audit\AuditLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * AUTH-1 with the linking rules from backend-design section 10:
 * 1. a known google_sub signs that user in;
 * 2. a matching email links automatically only when both sides are verified;
 * 3. otherwise, an unknown verified Google email creates a new, verified account.
 */
final class SignInWithGoogle
{
    public function __construct(private AuditLogger $audit) {}

    public function handle(string $sub, string $email, bool $emailVerified, ?string $firstName, ?string $lastName): User
    {
        $linked = GoogleAccount::query()->with('user')->where('google_sub', $sub)->first();

        if ($linked !== null) {
            return $linked->user;
        }

        $existing = User::query()->where('email', $email)->first();

        if ($existing !== null) {
            if (! $emailVerified || $existing->email_verified_at === null) {
                throw ValidationException::withMessages([
                    'email' => __('An account with :email exists. Sign in with your password or passkey first, then connect Google from your profile.', ['email' => $email]),
                ]);
            }

            return DB::transaction(function () use ($existing, $sub, $email) {
                $this->link($existing, $sub, $email);

                return $existing;
            });
        }

        if (! $emailVerified) {
            throw ValidationException::withMessages(['email' => __('Google has not verified this email address, so it cannot be used to sign up.')]);
        }

        return DB::transaction(function () use ($sub, $email, $firstName, $lastName) {
            $user = new User(['first_name' => $firstName ?: $email, 'last_name' => $lastName ?? '', 'email' => $email]);
            $user->markEmailAsVerified();
            $user->refresh();
            $this->link($user, $sub, $email);

            return $user;
        });
    }

    /**
     * Connect Google to a signed-in user from the profile page.
     */
    public function link(User $user, string $sub, string $email): GoogleAccount
    {
        $taken = GoogleAccount::query()->where('google_sub', $sub)->where('user_id', '!=', $user->id)->exists();

        if ($taken) {
            throw ValidationException::withMessages(['google' => __('This Google account is already connected to another user.')]);
        }

        $account = GoogleAccount::query()->updateOrCreate(['user_id' => $user->id], ['google_sub' => $sub, 'email' => $email, 'revoked_at' => null]);
        $this->audit->record('google_linked', $user, ['google_email' => $email], actor: $user);

        return $account;
    }
}
