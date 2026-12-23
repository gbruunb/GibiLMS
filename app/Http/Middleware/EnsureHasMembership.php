<?php

namespace App\Http\Middleware;

use App\Support\Tenancy\TenantDB;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Accounts with no institution yet only see the join page (answer to backend-design section 20).
 */
final class EnsureHasMembership
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user !== null && ! $user->is_platform_admin && TenantDB::membershipIds($user) === []) {
            return redirect()->route('join.show');
        }

        return $next($request);
    }
}
