<?php

namespace App\Modules\Courses\Actions;

use App\Models\User;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Courses\Models\Section;
use App\Modules\Notifications\Channels\FastUnbChannel;
use App\Modules\Notifications\Notifications\CourseInvitationNotification;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

/**
 * Staff and admins arrive only by invitation (answer to backend-design section 20).
 * Only a hash of the token is stored; the link carries the token itself.
 */
final class CreateInvitation
{
    /**
     * @param  'institution_admin'|'instructor'|'ta'|'student'  $role
     */
    public function handle(string $email, string $role, ?Section $section = null, ?int $invitedBy = null, ?string $studentCode = null, ?string $name = null): Invitation
    {
        $token = Str::random(40);
        $email = Str::lower(trim($email));

        $invitation = Invitation::query()->create([
            'section_id' => $section?->id,
            'email' => $email,
            'student_code' => $studentCode,
            'name' => $name,
            'role' => $role,
            'token_hash' => hash('sha256', $token),
            'invited_by' => $invitedBy,
            'expires_at' => now()->addDays(14),
        ]);

        $institution = Tenancy::current()->get();

        Notification::route(FastUnbChannel::class, $email)->notify(new CourseInvitationNotification(
            courseName: $section ? "{$section->course->code} {$section->course->title}" : (string) $institution?->name,
            institutionName: (string) $institution?->name,
            inviteUrl: route('invite.show', ['token' => $token]),
        ));

        // Someone who already has an account also sees it in the bell.
        $user = User::query()->where('email', $email)->first();

        if ($user !== null) {
            app(NotifyInvitations::class)->handle($user, $invitation->load(['section.course', 'institution']));
        }

        return $invitation;
    }
}
