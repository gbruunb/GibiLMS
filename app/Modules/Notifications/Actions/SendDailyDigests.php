<?php

namespace App\Modules\Notifications\Actions;

use App\Models\User;
use App\Modules\Notifications\Notifications\DailyDigestNotification;
use App\Modules\Notifications\Notifications\LmsNotification;
use Carbon\CarbonImmutable;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\DB;

/**
 * Daily at 18:00 Thai time: one email per user who chose the summary for
 * email, listing the day's unread notifications (P8, NTF-3).
 */
final class SendDailyDigests
{
    public function handle(): int
    {
        $userIds = DB::table('notification_preferences')->where('channel', 'email')->where('mode', 'digest')->distinct()->pluck('user_id');
        $since = CarbonImmutable::now()->subDay();
        $date = CarbonImmutable::now('Asia/Bangkok')->translatedFormat('j F Y');
        $sent = 0;

        foreach (User::query()->whereIn('id', $userIds)->get() as $user) {
            $lines = DatabaseNotification::query()
                ->where('notifiable_type', $user->getMorphClass())
                ->where('notifiable_id', $user->id)
                ->where('type', LmsNotification::class)
                ->whereNull('read_at')
                ->where('created_at', '>=', $since)
                ->latest()
                ->limit(30)
                ->get()
                ->map(fn (DatabaseNotification $n) => trim(($n->data['course'] ?? '').': '.($n->data['title'] ?? '')))
                ->all();

            if ($lines !== []) {
                $user->notify(new DailyDigestNotification($date, array_values($lines)));
                $sent++;
            }
        }

        return $sent;
    }
}
