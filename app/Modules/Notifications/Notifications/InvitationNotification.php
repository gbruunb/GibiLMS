<?php

namespace App\Modules\Notifications\Notifications;

use App\Models\User;
use App\Modules\Courses\Models\Invitation;
use Illuminate\Notifications\Notification;

/**
 * An invitation in the bell, next to the email (UAT feedback: people do not
 * always check their email). The link opens the invitation by id for the
 * signed-in owner of that email; the secret token stays in the email only.
 */
final class InvitationNotification extends Notification
{
    public function __construct(public Invitation $invitation) {}

    /**
     * @return list<string>
     */
    public function via(User $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(User $notifiable): array
    {
        $roles = [
            'institution_admin' => 'Institution admin',
            'instructor' => 'Instructor',
            'ta' => 'Teaching assistant',
            'student' => 'Student',
        ];
        $section = $this->invitation->section;

        return [
            'kind' => 'invitation',
            'invitation_id' => $this->invitation->id,
            'title' => (string) __('You are invited as :role', ['role' => __($roles[$this->invitation->role] ?? $this->invitation->role)]),
            'course' => $section ? "{$section->course->code} {$section->course->title} {$section->name}" : '',
            'institution' => (string) $this->invitation->institution->name,
            'url' => route('invitations.show', ['invitation' => $this->invitation->id]),
            'section_id' => $this->invitation->section_id,
            'due_at' => null,
        ];
    }
}
