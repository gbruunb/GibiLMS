<?php

namespace App\Support\Inertia;

use Closure;
use Inertia\DeferProp;
use Inertia\Inertia;

/**
 * A deferred prop that is only deferred when the user opens the page.
 *
 * After a form action (mute a course, a wrong join code, a grade) the server
 * redirects back to the same page. A deferred prop would then be empty and
 * load again, so the page flashes its skeleton for nothing. Right after an
 * action the prop is sent with the page instead (KeepPageAfterAction).
 */
final class Deferred
{
    public static function prop(callable $callback): DeferProp|Closure
    {
        $request = request();

        if ($request->hasSession() && $request->session()->get(KeepPageAfterAction::KEY)) {
            return Closure::fromCallable($callback);
        }

        return Inertia::defer($callback);
    }
}
