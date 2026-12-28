<?php

namespace App\Support\Tenancy;

use App\Modules\Institutions\Models\Institution;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\Response;

/**
 * Middleware `institution` for every /u/{institution}/... route (TEN-4).
 * The slug alone is never trusted: the user must be an active member.
 * Anything else is a 404 so other institutions' existence is not revealed.
 */
final class ResolveInstitution
{
    public function handle(Request $request, Closure $next): Response
    {
        $slug = $request->route('institution');
        $slug = $slug instanceof Institution ? $slug->slug : (string) $slug;

        $institution = Tenancy::acrossInstitutions(
            fn () => Institution::query()->where('slug', $slug)->where('status', 'active')->first(),
        );

        $user = $request->user();

        $isMember = $institution !== null && $user !== null && DB::table('institution_members')
            ->where('institution_id', $institution->id)
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->exists();

        abort_unless($isMember, 404);

        Tenancy::set($institution);

        // Pages outside an institution (My work) link "Courses" here next time.
        if ($request->hasSession()) {
            $request->session()->put('last_institution_id', $institution->id);
        }

        URL::defaults(['institution' => $institution->slug]);
        // Controllers read the institution from Tenancy; leaving the slug as a route
        // parameter would be passed into the first controller argument.
        $request->route()?->forgetParameter('institution');

        return $next($request);
    }
}
