<?php

namespace App\Http\Controllers;

use App\Support\Tenancy\TenantDB;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * `/` decides on the server, so no page flashes before the redirect (to-do N5).
 */
final class HomeController extends Controller
{
    public function __invoke(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            return redirect()->route('login');
        }

        if (! $user->is_platform_admin && TenantDB::membershipIds($user) === []) {
            return redirect()->route('join.show');
        }

        return redirect()->route('my-work');
    }
}
