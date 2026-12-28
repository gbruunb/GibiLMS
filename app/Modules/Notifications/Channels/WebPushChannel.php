<?php

namespace App\Modules\Notifications\Channels;

use App\Models\User;
use App\Modules\Notifications\Support\PushEndpoint;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;

/**
 * Browser push with VAPID keys (WEBPUSH_PUBLIC_KEY, WEBPUSH_PRIVATE_KEY).
 * Without keys it does nothing; expired subscriptions are removed.
 */
final class WebPushChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        $public = config('services.webpush.public_key');
        $private = config('services.webpush.private_key');

        if (! $notifiable instanceof User || ! $public || ! $private || ! method_exists($notification, 'toWebPush')) {
            return;
        }

        $subscriptions = DB::table('push_subscriptions')->where('user_id', $notifiable->id)->get()
            // Rows saved before endpoints were checked.
            ->filter(fn (\stdClass $row) => PushEndpoint::isAllowed((string) $row->endpoint));

        if ($subscriptions->isEmpty()) {
            return;
        }

        $push = new WebPush(['VAPID' => ['subject' => (string) config('app.url'), 'publicKey' => $public, 'privateKey' => $private]]);
        $payload = (string) json_encode($notification->toWebPush($notifiable), JSON_UNESCAPED_UNICODE);

        foreach ($subscriptions as $row) {
            /** @var array{p256dh: string, auth: string} $keys */
            $keys = json_decode((string) $row->keys, true);
            $push->queueNotification(Subscription::create(['endpoint' => $row->endpoint, 'publicKey' => $keys['p256dh'], 'authToken' => $keys['auth']]), $payload);
        }

        foreach ($push->flush() as $report) {
            if ($report->isSubscriptionExpired()) {
                DB::table('push_subscriptions')->where('endpoint', $report->getEndpoint())->delete();
            } elseif (! $report->isSuccess()) {
                Log::warning('Web push failed', ['reason' => $report->getReason()]);
            }
        }
    }
}
