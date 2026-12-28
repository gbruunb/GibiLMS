<?php

namespace App\Modules\Integrations\Controllers;

use App\Http\Controllers\Controller;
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
use Laravel\Socialite\Two\InvalidStateException;
use Laravel\Socialite\Two\User as GoogleUser;
use Throwable;

/**
 * Sign-in asks only for openid, email and profile.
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

    public function settings(Request $request): Response
    {
        $account = $request->user()->googleAccount;

        return Inertia::render('settings/google', [
            'account' => $account ? ['email' => $account->email] : null,
            'configured' => (bool) config('services.google.client_id'),
            'hasPassword' => $request->user()->password !== null,
        ]);
    }

    public function callback(Request $request, SignInWithGoogle $signIn): RedirectResponse
    {
        try {
            /** @var GoogleUser $google */
            $google = Socialite::driver('google')->user();
        } catch (Throwable $e) {
            // Pressing Cancel at Google, or a page left open too long, is not a fault here.
            if (! $request->has('error') && ! $e instanceof InvalidStateException) {
                report($e);
            }
            $request->session()->forget('google.connect');
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Google sign-in did not finish. Try again.')]);

            return redirect()->route($request->user() ? 'google.settings' : 'login');
        }

        $raw = $google->getRaw();
        $verified = (bool) ($raw['email_verified'] ?? $raw['verified_email'] ?? false);

        try {
            if ($request->session()->pull('google.connect') && $request->user()) {
                $signIn->link($request->user(), (string) $google->getId(), (string) $google->getEmail());
                Inertia::flash('toast', ['type' => 'success', 'message' => __('Google account connected.')]);

                return redirect()->route('google.settings');
            }

            $user = $signIn->handle((string) $google->getId(), (string) $google->getEmail(), $verified, $raw['given_name'] ?? null, $raw['family_name'] ?? null);
        } catch (ValidationException $e) {
            // Not tied to a form field, so it is a toast rather than an inline error.
            Inertia::flash('toast', ['type' => 'error', 'message' => (string) collect($e->errors())->flatten()->first()]);

            return redirect()->route($request->user() ? 'google.settings' : 'login');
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
                Inertia::flash('toast', ['type' => 'error', 'message' => __('Set a password or add a passkey first, so you can still sign in without Google.')]);

                return back();
            }

            $account->delete();
            $audit->recordForPerson('google_unlinked', $request->user());
            Inertia::flash('toast', ['type' => 'success', 'message' => __('Google account disconnected.')]);
        }

        return back();
    }
}
