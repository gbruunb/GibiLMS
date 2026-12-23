<?php

namespace App\Modules\Notifications\Notifications;

use App\Models\User;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Notifications\Channels\FastUnbChannel;
use Illuminate\Notifications\Notification;

/**
 * "สรุปรายวัน" (NTF-3). items is a Markdown list; if the FastUNB spike shows
 * Markdown does not render, switch to a count plus link (spec).
 */
final class DailyDigestNotification extends Notification
{
    /**
     * @param  list<string>  $lines
     */
    public function __construct(public string $date, public array $lines) {}

    /**
     * @return list<class-string>
     */
    public function via(object $notifiable): array
    {
        return [FastUnbChannel::class];
    }

    public function toFastUnb(User $notifiable): EmailMessage
    {
        return new EmailMessage('daily_digest', $notifiable->email, $notifiable->first_name, $notifiable->last_name, [
            'summary_date' => $this->date,
            'items' => implode("\n", array_map(fn ($l) => "- {$l}", $this->lines)),
            'todo_url' => route('my-work'),
        ]);
    }
}
