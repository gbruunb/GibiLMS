<?php

namespace App\Support\Localization;

/**
 * JSON translations shared by Laravel (__()) and React (useT()).
 * Laravel-Lang strings live in lang/{locale}.json, GibiLMS strings in
 * lang/app/{locale}.json. English keys are the source text.
 */
final class Translations
{
    public const LOCALES = ['th', 'en'];

    /** @var array<string, array<string, string>> */
    private static array $cache = [];

    /**
     * @return array<string, string>
     */
    public static function for(string $locale): array
    {
        return self::$cache[$locale] ??= array_merge(
            self::read(lang_path("{$locale}.json")),
            self::read(lang_path("app/{$locale}.json")),
        );
    }

    /**
     * @return array<string, string>
     */
    private static function read(string $path): array
    {
        if (! is_file($path)) {
            return [];
        }

        /** @var array<string, string> */
        return json_decode((string) file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);
    }
}
