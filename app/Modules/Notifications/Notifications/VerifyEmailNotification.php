<?php

namespace App\Modules\Notifications\Notifications;

use App\Models\User;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Notifications\Channels\FastUnbChannel;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Notifications\Notification;

final class VerifyEmailNotification extends Notification
{
    /**
     * @return list<class-string>
     */
    public function via(object $notifiable): array
    {
        return [FastUnbChannel::class];
    }

    public function toFastUnb(User $notifiable): EmailMessage
    {
        // Reuse Laravel's signed URL builder so verification routes keep working.
        $url = (new class extends VerifyEmail
        {
            public function url(User $user): string
            {
                return $this->verificationUrl($user);
            }
        })->url($notifiable);

        return new EmailMessage('verify_email', $notifiable->email, $notifiable->first_name, $notifiable->last_name, [
            'verify_url' => $url,
        ]);
    }
}
