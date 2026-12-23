<?php

namespace App\Modules\Notifications\Notifications;

use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Notifications\Channels\FastUnbChannel;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Notifications\Notification;

/**
 * "เชิญเข้าชั้น" email (spec template table). Sent to an address that may not
 * have an account yet, so it goes to an on-demand notifiable.
 */
final class CourseInvitationNotification extends Notification
{
    public function __construct(
        public string $courseName,
        public string $institutionName,
        public string $inviteUrl,
    ) {}

    /**
     * @return list<class-string>
     */
    public function via(object $notifiable): array
    {
        return [FastUnbChannel::class];
    }

    public function toFastUnb(AnonymousNotifiable $notifiable): EmailMessage
    {
        return new EmailMessage('course_invite', (string) $notifiable->routeNotificationFor(FastUnbChannel::class), variables: [
            'course_name' => $this->courseName,
            'institution_name' => $this->institutionName,
            'invite_url' => $this->inviteUrl,
        ]);
    }
}
