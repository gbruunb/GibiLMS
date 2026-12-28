<?php

namespace App\Providers;

use App\Actions\Fortify\AttemptToAuthenticate;
use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\RedirectIfTwoFactorAuthenticatable;
use App\Actions\Fortify\ResetUserPassword;
use App\Http\Responses\LogoutResponse;
use App\Http\Responses\PasswordResetLinkResponse;
use App\Http\Responses\PasswordResetResponse;
use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password as PasswordBroker;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Laravel\Fortify\Actions\AttemptToAuthenticate as FortifyAttemptToAuthenticate;
use Laravel\Fortify\Actions\RedirectIfTwoFactorAuthenticatable as FortifyRedirectIfTwoFactorAuthenticatable;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse;
use Laravel\Fortify\Contracts\LogoutResponse as LogoutResponseContract;
use Laravel\Fortify\Contracts\PasswordResetResponse as PasswordResetResponseContract;
use Laravel\Fortify\Contracts\SuccessfulPasswordResetLinkRequestResponse;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(LogoutResponseContract::class, LogoutResponse::class);
        $this->app->bind(FortifyAttemptToAuthenticate::class, AttemptToAuthenticate::class);
        $this->app->bind(FortifyRedirectIfTwoFactorAuthenticatable::class, RedirectIfTwoFactorAuthenticatable::class);
        $this->app->bind(PasswordResetResponseContract::class, PasswordResetResponse::class);
        $this->app->bind(SuccessfulPasswordResetLinkRequestResponse::class, PasswordResetLinkResponse::class);
        $this->app->bind(FailedPasswordResetLinkRequestResponse::class, PasswordResetLinkResponse::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureActions();
        $this->configureViews();
        $this->configureRateLimiting();
    }

    /**
     * Configure Fortify actions.
     */
    private function configureActions(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::createUsersUsing(CreateNewUser::class);
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'canUseGoogle' => (bool) config('services.google.client_id'),
        ]));

        Fortify::resetPasswordView(function (Request $request) {
            $email = (string) $request->query('email');
            $token = (string) $request->route('token');
            $user = User::where('email', $email)->first();

            // A used, expired or altered link goes back to "forgot password"
            // with the address filled in, instead of a form that fails only on
            // submit (UAT AUTH-05 step 6 and 7).
            if (! $user || ! PasswordBroker::broker()->tokenExists($user, $token)) {
                Inertia::flash('toast', [
                    'type' => 'warning',
                    'message' => __('This reset link has been used or has expired. Ask for a new one.'),
                ]);

                return redirect()->route('password.request', ['email' => $email ?: null]);
            }

            return Inertia::render('auth/reset-password', [
                'email' => $email,
                'token' => $token,
                'passwordRules' => Password::defaults()->toPasswordRulesString(),
            ]);
        });

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('auth/forgot-password', [
            'email' => (string) $request->query('email'),
        ]));

        Fortify::verifyEmailView(fn (Request $request) => Inertia::render('auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::registerView(fn () => Inertia::render('auth/register', [
            'passwordRules' => Password::defaults()->toPasswordRulesString(),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        // Password confirmation is a dialog, not a page: go back to where the
        // user was and open it there (lib/confirm-password.ts). The dialog
        // retries the visit that needed it; cancel just stays on this page.
        Fortify::confirmPasswordView(function (Request $request) {
            $retry = $request->session()->pull('url.intended');
            $back = (string) $request->headers->get('referer');

            // No page to go back to, or going back would ask again (a loop).
            if ($back === '' || $back === $retry || str_contains($back, '/user/confirm-password')) {
                $back = route('profile.edit');
            }

            // No password (signed up with Google): the dialog offers Google instead.
            $user = $request->user();
            $withGoogle = $user !== null && $user->password === null && $user->googleAccount !== null;

            Inertia::flash('confirmPassword', ['retry' => $retry, 'withGoogle' => $withGoogle]);

            return redirect()->to($back);
        });
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(Str::lower($request->input(Fortify::username())).'|'.$request->ip());

            // No 429 page: back to the form with the wait time, shown as a live countdown.
            return Limit::perMinute(5)->by($throttleKey)->response(function (Request $request, array $headers) {
                Inertia::flash('lockout', (int) ($headers['Retry-After'] ?? 60));

                return back()->withInput($request->only(Fortify::username(), 'remember'));
            });
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }
}
