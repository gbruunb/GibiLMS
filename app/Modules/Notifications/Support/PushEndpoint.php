<?php

namespace App\Modules\Notifications\Support;

/**
 * The server sends requests to the address a browser registers, so only the
 * browsers' own push services are accepted. Anything else could point the
 * server at an internal address.
 */
final class PushEndpoint
{
    /** Chrome and Edge on Android, Firefox, Safari, Edge on Windows. */
    private const HOSTS = [
        'fcm.googleapis.com',
        'push.services.mozilla.com',
        'push.apple.com',
        'notify.windows.com',
    ];

    public static function isAllowed(string $url): bool
    {
        $parts = parse_url($url);

        if (! is_array($parts) || ($parts['scheme'] ?? '') !== 'https' || isset($parts['user']) || ($parts['port'] ?? 443) !== 443) {
            return false;
        }

        $host = strtolower($parts['host'] ?? '');

        foreach (self::HOSTS as $allowed) {
            if ($host === $allowed || str_ends_with($host, ".{$allowed}")) {
                return true;
            }
        }

        return false;
    }
}
