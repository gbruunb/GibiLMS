<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Modules\Institutions\Models\Institution;
use App\Support\Localization\Translations;
use App\Support\Tenancy\Tenancy;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Shared with every page. Only the fields the screens need are sent, never
     * whole models (docs/backend-design.md section 10).
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $locale = app()->getLocale();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user ? self::userData($user) : null,
            ],
            // Resolved lazily: the institution is only known after ResolveInstitution ran.
            'currentInstitution' => fn () => self::institutionData(Tenancy::current()->get()),
            'memberships' => fn () => $user ? self::memberships($user) : [],
            'locale' => $locale,
            'unreadNotifications' => fn () => $user?->unreadNotifications()->count() ?? 0,
            // Sent once per locale and cached by the browser across visits.
            'translations' => Inertia::once(fn () => Translations::for($locale))->as("translations-{$locale}"),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function userData(User $user): array
    {
        return [
            'id' => $user->id,
            'first_name' => $user->first_name,
            'last_name' => $user->last_name,
            'name' => $user->name,
            'email' => $user->email,
            'email_verified_at' => $user->email_verified_at?->toIso8601String(),
            'google_email' => $user->googleAccount?->email,
            'google_drive' => (bool) $user->googleAccount?->hasDrive(),
            'is_platform_admin' => $user->is_platform_admin,
            'locale' => $user->locale,
        ];
    }

    /**
     * @return array{id: int, slug: string, name: string}|null
     */
    private static function institutionData(?Institution $institution): ?array
    {
        return $institution ? ['id' => $institution->id, 'slug' => $institution->slug, 'name' => $institution->name] : null;
    }

    /**
     * @return array<int, array{id: int, slug: string, name: string, role: string}>
     */
    private static function memberships(User $user): array
    {
        return $user->institutions()
            ->orderBy('name')
            ->get(['institutions.id', 'institutions.slug', 'institutions.name'])
            ->map(fn (Institution $i) => [
                'id' => $i->id,
                'slug' => $i->slug,
                'name' => $i->name,
                'role' => (string) $i->getAttribute('pivot')?->getAttribute('role'),
            ])
            ->values()
            ->all();
    }
}
