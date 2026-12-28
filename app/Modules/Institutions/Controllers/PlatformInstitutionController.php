<?php

namespace App\Modules\Institutions\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Institutions\Actions\CreateInstitution;
use App\Modules\Institutions\Models\Institution;
use App\Modules\Integrations\Services\R2Usage;
use App\Support\Inertia\Deferred;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Platform admin: list, users, storage and status per university (spec screen table).
 * No access to coursework or grades.
 */
final class PlatformInstitutionController extends Controller
{
    public function index(R2Usage $usage): Response
    {
        $storage = DB::table('files')->selectRaw('institution_id, sum(size) as bytes')->groupBy('institution_id')->pluck('bytes', 'institution_id');
        $users = DB::table('institution_members')->selectRaw('institution_id, count(*) as total')->where('status', 'active')->groupBy('institution_id')->pluck('total', 'institution_id');

        return Inertia::render('platform/institutions', [
            'institutions' => Institution::query()->orderBy('name')->get()->map(fn (Institution $i) => [
                'id' => $i->id,
                'name' => $i->name,
                'slug' => $i->slug,
                'status' => $i->status,
                'users' => (int) ($users[$i->id] ?? 0),
                'storageBytes' => (int) ($storage[$i->id] ?? 0),
            ])->values(),
            // Asks Cloudflare (cached a few minutes), so it loads after the list.
            'r2' => Deferred::prop(fn () => $usage->snapshot()),
        ]);
    }

    /** Read the usage again now instead of waiting for the cache. */
    public function refreshUsage(R2Usage $usage): RedirectResponse
    {
        $usage->snapshot(fresh: true);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Storage usage updated.')]);

        return back();
    }

    public function store(Request $request, CreateInstitution $create): RedirectResponse
    {
        $this->authorize('create', Institution::class);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['required', 'string', 'max:50', 'alpha_dash:ascii', 'lowercase', 'unique:institutions,slug'],
            'admin_email' => ['required', 'email', 'max:255'],
        ]);

        $create->handle($data['name'], $data['slug'], $data['admin_email']);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Institution created and admin invited.')]);

        return back();
    }
}
