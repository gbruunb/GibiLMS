<?php

namespace App\Support;

/**
 * The Content-Disposition header for a download, so a Thai file name arrives
 * intact: a UTF-8 name for browsers that read it, and a plain ASCII fallback
 * (same extension) for the few that do not.
 */
final class DownloadName
{
    public static function contentDisposition(string $name): string
    {
        $name = self::clean($name);

        return 'attachment; filename="'.self::asciiFallback($name).'"; filename*=UTF-8\'\''.rawurlencode($name);
    }

    /** No line breaks or path parts: a name, not a header or a folder. */
    public static function clean(string $name): string
    {
        $name = trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', '', basename(str_replace('\\', '/', $name))));

        return $name === '' ? 'file' : $name;
    }

    public static function asciiFallback(string $name): string
    {
        $dot = strrpos($name, '.');
        $base = $dot === false || $dot === 0 ? $name : substr($name, 0, $dot);
        $ext = $dot === false || $dot === 0 ? '' : substr($name, $dot);

        $base = (string) preg_replace('/[^A-Za-z0-9._-]+/', '_', $base);
        $base = trim($base, '_');
        $ext = (string) preg_replace('/[^A-Za-z0-9.]+/', '', $ext);

        return ($base === '' ? 'file' : $base).$ext;
    }
}
