<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Notifications\Notifications\InvitationNotification;
use App\Support\Tenancy\Tenancy;

/**
 * Puts the usable invitations for a user's email in their notifications,
 * once each. Runs when an invitation is sent to an existing account, and when
 * someone verifies their email or signs in (invitations sent before they had
 * an account).
 */
final class NotifyInvitations
{
    public function handle(User $user, ?Invitation $only = null): void
    {
        if (! $user->hasVerifiedEmail()) {
            return;
        }

        $invitations = $only !== null ? collect([$only]) : Tenancy::acrossInstitutions(fn () => Invitation::query()
            ->with(['section.course', 'institution'])
            ->where('email', strtolower($user->email))
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->get());

        foreach ($invitations as $invitation) {
            $already = $user->notifications()
                ->where('data->invitation_id', $invitation->id)
                ->exists();

            if (! $already && $invitation->isUsable()) {
                $user->notify(new InvitationNotification($invitation));
            }
        }
    }
}
