<?php

namespace App\Modules\Integrations\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Integrations\Actions\ConnectGoogleDrive;
use App\Modules\Integrations\Actions\SignInWithGoogle;
use App\Support\Audit\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\GoogleProvider;
use Laravel\Socialite\Two\User as GoogleUser;

/**
 * Sign-in asks only for openid, email and profile. Drive access (drive.file)
 * is requested separately when the user first connects Drive (spec consent rule).
 */
final class GoogleController extends Controller
{
    public function redirect(): RedirectResponse
    {
        return $this->google()->redirect();
    }

    public function connect(Request $request): RedirectResponse
    {
        $request->session()->put('google.connect', true);

        return $this->google()->redirect();
    }

    /**
     * Separate consent for Drive (spec): drive.file only, offline so the queue can
     * make copies and snapshots later.
     */
    public function connectDrive(Request $request): RedirectResponse
    {
        $request->session()->put('google.drive', true);

        return $this->google()
            ->scopes(['https://www.googleapis.com/auth/drive.file'])
            ->with(['access_type' => 'offline', 'prompt' => 'consent', 'include_granted_scopes' => 'true'])
            ->redirect();
    }

    public function settings(Request $request): Response
    {
        $account = $request->user()->googleAccount;

        return Inertia::render('settings/google', [
            'account' => $account ? [
                'email' => $account->email,
                'drive' => $account->hasDrive(),
                'revoked' => $account->revoked_at !== null,
                'connectedAt' => $account->drive_connected_at?->toIso8601String(),
            ] : null,
            'configured' => (bool) config('services.google.client_id'),
            'hasPassword' => $request->user()->password !== null,
        ]);
    }

    public function callback(Request $request, SignInWithGoogle $signIn, ConnectGoogleDrive $connectDrive): RedirectResponse
    {
        /** @var GoogleUser $google */
        $google = Socialite::driver('google')->user();
        $raw = $google->getRaw();
        $verified = (bool) ($raw['email_verified'] ?? $raw['verified_email'] ?? false);

        if ($request->session()->pull('google.drive') && $request->user()) {
            try {
                $connectDrive->handle($request->user(), (string) $google->getId(), (string) $google->getEmail(), $google->refreshToken, array_values(array_map('strval', $google->approvedScopes)));
                Inertia::flash('toast', ['type' => 'success', 'message' => __('Google Drive connected.')]);
            } catch (ValidationException $e) {
                return redirect()->route('google.settings')->withErrors($e->errors());
            }

            return redirect()->intended(route('google.settings'));
        }

        try {
            if ($request->session()->pull('google.connect') && $request->user()) {
                $signIn->link($request->user(), (string) $google->getId(), (string) $google->getEmail());
                Inertia::flash('toast', ['type' => 'success', 'message' => __('Google account connected.')]);

                return redirect()->route('google.settings');
            }

            $user = $signIn->handle((string) $google->getId(), (string) $google->getEmail(), $verified, $raw['given_name'] ?? null, $raw['family_name'] ?? null);
        } catch (ValidationException $e) {
            return redirect()->route($request->user() ? 'google.settings' : 'login')->withErrors($e->errors());
        }

        Auth::login($user, remember: true);
        $request->session()->regenerate();

        return redirect()->intended(route('home'));
    }

    private function google(): GoogleProvider
    {
        /** @var GoogleProvider $driver */
        $driver = Socialite::driver('google');

        return $driver->scopes(['openid', 'email', 'profile']);
    }

    public function disconnect(Request $request, AuditLogger $audit): RedirectResponse
    {
        $account = $request->user()->googleAccount;

        if ($account !== null) {
            if ($request->user()->password === null) {
                throw ValidationException::withMessages(['google' => __('Set a password or add a passkey first, so you can still sign in without Google.')]);
            }

            $account->delete();
            $audit->record('google_unlinked', $request->user());
        }

        return back();
    }
}
