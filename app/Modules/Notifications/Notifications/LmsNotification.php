<?php

namespace App\Modules\Notifications\Notifications;

use App\Models\User;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Notifications\Channels\FastUnbChannel;
use App\Modules\Notifications\Channels\WebPushChannel;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Support\NotificationPreferences;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

/**
 * Every LMS notification names the work, the course and the time, and links
 * straight to it (NTF-1, P3). Channels follow the user's preferences.
 * Emails never contain scores (MAIL-8).
 */
final class LmsNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /**
     * @param  string  $kind  assignment_new, assignment_due, assignment_returned, grades_released, announcement, submitted, excused
     * @param  array<string, string>  $emailVariables
     */
    public function __construct(
        public string $kind,
        public string $title,
        public string $course,
        public string $institution,
        public string $url,
        public ?int $sectionId,
        public ?string $dueAt = null,
        public array $emailVariables = [],
    ) {
        $this->onQueue('default');
    }

    /**
     * @return list<string|class-string>
     */
    public function via(User $notifiable): array
    {
        $prefs = app(NotificationPreferences::class);
        $channels = [];

        if ($prefs->mode($notifiable, $this->sectionId, NotificationChannel::InApp) !== NotificationMode::Off) {
            $channels[] = 'database';
        }

        if ($this->hasEmailTemplate() && $prefs->mode($notifiable, $this->sectionId, NotificationChannel::Email) === NotificationMode::Instant) {
            $channels[] = FastUnbChannel::class;
        }

        if ($prefs->mode($notifiable, $this->sectionId, NotificationChannel::Push) === NotificationMode::Instant) {
            $channels[] = WebPushChannel::class;
        }

        return $channels;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(User $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'title' => $this->title,
            'course' => $this->course,
            'institution' => $this->institution,
            'url' => $this->url,
            'section_id' => $this->sectionId,
            'due_at' => $this->dueAt,
        ];
    }

    public function toFastUnb(User $notifiable): EmailMessage
    {
        return new EmailMessage($this->kind, $notifiable->email, $notifiable->first_name, $notifiable->last_name, [
            'course_name' => $this->course,
            'institution_name' => $this->institution,
            'assignment_title' => $this->title,
            'assignment_url' => $this->url,
            // Always sent: FastUNB rejects a send (422) when a template variable is missing.
            'due_at' => $this->emailVariables['due_at'] ?? __('No due date'),
        ]);
    }

    /**
     * @return array{title: string, body: string, url: string}
     */
    public function toWebPush(User $notifiable): array
    {
        return ['title' => $this->title, 'body' => $this->course, 'url' => $this->url];
    }

    private function hasEmailTemplate(): bool
    {
        return in_array($this->kind, ['assignment_new', 'assignment_due', 'assignment_returned', 'grades_released'], true);
    }
}
