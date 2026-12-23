<?php

namespace App\Modules\Notifications\Channels;

use App\Models\User;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Notifications\Jobs\SendEmail;
use App\Modules\Notifications\Models\EmailMessageLog;
use App\Support\Tenancy\Tenancy;
use Carbon\CarbonImmutable;
use Illuminate\Notifications\Notification;
use LogicException;

/**
 * Notification channel "fastunb". The notification builds an EmailMessage in
 * toFastUnb(); sending happens later on the queue so a failing email never
 * fails the action that triggered it (MAIL-1).
 */
final class FastUnbChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        if (! method_exists($notification, 'toFastUnb')) {
            throw new LogicException($notification::class.' must implement toFastUnb().');
        }

        /** @var EmailMessage $message */
        $message = $notification->toFastUnb($notifiable);

        $log = EmailMessageLog::query()->create([
            'institution_id' => Tenancy::id(),
            'user_id' => $notifiable instanceof User ? $notifiable->id : null,
            'template' => $message->template,
            'status' => 'queued',
            'expires_at' => method_exists($notification, 'expiresAt') ? $notification->expiresAt() : CarbonImmutable::now()->addDay(),
        ]);

        SendEmail::dispatch($message, $log->id)->afterCommit();
    }
}
