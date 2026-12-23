<?php

namespace App\Support\Localization;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The user's own language wins, then the app default (Thai). The
 * institution's language applies once its pages set it (TEN-5).
 */
final class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $locale = $request->user()->locale ?? $request->session()->get('locale');

        if (is_string($locale) && in_array($locale, Translations::LOCALES, true)) {
            app()->setLocale($locale);
        }

        return $next($request);
    }
}
