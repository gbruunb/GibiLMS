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

    /**
     * Confirms it is the account holder by signing in at Google again, in
     * place of a password the account does not have. Google is asked to
     * re-authenticate (max_age=0), so an unattended open session is not enough.
     */
    public function confirm(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->password !== null || $user->googleAccount === null) {
            return redirect()->route('security.edit');
        }

        $request->session()->put('google.confirm', $this->sameSitePath((string) $request->query('retry')) ?? route('security.edit', absolute: false));

        return $this->google()->with(['max_age' => '0', 'prompt' => 'select_account'])->redirect();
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
            $request->session()->forget(['google.connect', 'google.confirm']);
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Google sign-in did not finish. Try again.')]);

            return redirect()->route($request->user() ? 'google.settings' : 'login');
        }

        $raw = $google->getRaw();
        $verified = (bool) ($raw['email_verified'] ?? $raw['verified_email'] ?? false);

        $confirming = $request->session()->pull('google.confirm');

        if ($confirming !== null && $request->user()) {
            // Only the Google account already connected to this user counts.
            if ($request->user()->googleAccount?->google_sub !== (string) $google->getId()) {
                Inertia::flash('toast', ['type' => 'error', 'message' => __('That is not the Google account connected to this account.')]);

                return redirect()->route('profile.edit');
            }

            $request->session()->passwordConfirmed();

            return redirect()->to($confirming);
        }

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

    /** A path on this site to return to, never another host. */
    private function sameSitePath(string $url): ?string
    {
        $path = parse_url($url, PHP_URL_PATH);
        $host = parse_url($url, PHP_URL_HOST);

        if (! is_string($path) || ! str_starts_with($path, '/') || str_starts_with($path, '//') || ($host !== null && $host !== request()->getHost())) {
            return null;
        }

        $query = parse_url($url, PHP_URL_QUERY);

        return $path.(is_string($query) ? '?'.$query : '');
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
