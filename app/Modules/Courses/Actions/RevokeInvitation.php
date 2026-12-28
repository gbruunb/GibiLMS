<?php

namespace App\Modules\Courses\Actions;

use App\Modules\Courses\Models\Invitation;
use App\Support\Audit\AuditLogger;

/**
 * Stops an invitation that has not been accepted. Every open link sent to the
 * same address for the same place stops with it.
 */
final class RevokeInvitation
{
    public function __construct(private AuditLogger $audit) {}

    public function handle(Invitation $invitation): void
    {
        Invitation::query()
            ->where('email', $invitation->email)
            ->where('section_id', $invitation->section_id)
            ->whereNull('accepted_at')
            ->where('expires_at', '>', now())
            ->update(['expires_at' => now()]);

        $this->audit->record('invitation_revoked', null, [
            'email' => $invitation->email,
            'section' => $invitation->section?->name,
        ]);
    }
}
