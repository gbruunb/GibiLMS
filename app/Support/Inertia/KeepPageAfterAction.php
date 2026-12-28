<?php

namespace App\Support\Inertia;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Marks the page a form action redirects to, so its deferred props come with
 * the page instead of loading again behind it (see Deferred).
 */
final class KeepPageAfterAction
{
    public const KEY = '_resolve_deferred';

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if ($request->header('X-Inertia') && ! $request->isMethod('GET')
            && $response->isRedirection() && $request->hasSession()) {
            $request->session()->flash(self::KEY, true);
        }

        return $response;
    }
}
