<?php

namespace App\Modules\Notifications\Notifications;

use App\Models\User;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Notifications\Channels\FastUnbChannel;
use Carbon\CarbonImmutable;
use Illuminate\Notifications\Notification;

/**
 * Reset link valid once for 15 minutes (MAIL-7).
 */
final class ResetPasswordNotification extends Notification
{
    public function __construct(public string $token) {}

    /**
     * @return list<class-string>
     */
    public function via(object $notifiable): array
    {
        return [FastUnbChannel::class];
    }

    public function toFastUnb(User $notifiable): EmailMessage
    {
        return new EmailMessage('reset_password', $notifiable->email, $notifiable->first_name, $notifiable->last_name, [
            'reset_url' => route('password.reset', ['token' => $this->token, 'email' => $notifiable->email]),
        ]);
    }

    public function expiresAt(): CarbonImmutable
    {
        return CarbonImmutable::now()->addMinutes((int) config('auth.passwords.users.expire'));
    }
}
