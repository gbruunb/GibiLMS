<?php

namespace App\Modules\Notifications\Support;

use App\Models\User;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use Illuminate\Support\Facades\DB;

/**
 * Resolves a user's choice: the section's own setting, then the user's
 * default, then the system default.
 */
final class NotificationPreferences
{
    private const DEFAULTS = [
        'in_app' => NotificationMode::Instant,
        'email' => NotificationMode::Instant,
        'push' => NotificationMode::Instant,
    ];

    public function mode(User $user, ?int $sectionId, NotificationChannel $channel): NotificationMode
    {
        $rows = DB::table('notification_preferences')
            ->where('user_id', $user->id)
            ->where('channel', $channel->value)
            ->where(fn ($q) => $q->whereNull('section_id')->when($sectionId, fn ($q) => $q->orWhere('section_id', $sectionId)))
            ->get(['section_id', 'mode']);

        $mode = ($sectionId !== null ? $rows->firstWhere('section_id', $sectionId)?->mode : null)
            ?? $rows->first(fn ($row) => $row->section_id === null)?->mode;

        return is_string($mode) ? NotificationMode::from($mode) : self::DEFAULTS[$channel->value];
    }

    public function set(User $user, ?int $institutionId, ?int $sectionId, NotificationChannel $channel, NotificationMode $mode): void
    {
        DB::table('notification_preferences')->where('user_id', $user->id)->where('channel', $channel->value)
            ->where(fn ($q) => $sectionId === null ? $q->whereNull('section_id') : $q->where('section_id', $sectionId))
            ->delete();

        DB::table('notification_preferences')->insert([
            'institution_id' => $institutionId,
            'user_id' => $user->id,
            'section_id' => $sectionId,
            'channel' => $channel->value,
            'mode' => $mode->value,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /** The section follows the user's own defaults again. */
    public function clearSection(User $user, int $sectionId): void
    {
        DB::table('notification_preferences')->where('user_id', $user->id)->where('section_id', $sectionId)->delete();
    }

    /** NTF-3: muting a section turns off every channel for it (in-app, email, push). */
    public function isMuted(User $user, int $sectionId): bool
    {
        return DB::table('notification_preferences')->where('user_id', $user->id)->where('section_id', $sectionId)
            ->where('channel', NotificationChannel::Email->value)->where('mode', NotificationMode::Off->value)->exists();
    }
}
