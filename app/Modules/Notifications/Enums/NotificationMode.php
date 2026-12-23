<?php

namespace App\Modules\Notifications\Enums;

/** Per channel and section: send now, bundle into the daily summary, or not at all (NTF-3). */
enum NotificationMode: string
{
    case Instant = 'instant';
    case Digest = 'digest';
    case Off = 'off';
}
