<?php

use App\Models\User;
use App\Modules\Notifications\Notifications\ResetPasswordNotification as ResetPassword;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::resetPasswords());
});

test('reset password link screen can be rendered', function () {
    $response = $this->get(route('password.request'));

    $response->assertOk();
});

test('reset password link can be requested', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class);
});

test('reset password screen can be rendered', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
        $response = $this->get(route('password.reset', ['token' => $notification->token, 'email' => $user->email]));

        $response->assertOk();

        return true;
    });
});

test('a used or expired reset link goes back to forgot password with the email filled in', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
        $link = route('password.reset', ['token' => $notification->token, 'email' => $user->email]);

        $this->post(route('password.update'), [
            'token' => $notification->token,
            'email' => $user->email,
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);
        auth()->logout();

        // Used once already (UAT AUTH-05 step 6).
        $this->get($link)->assertRedirect(route('password.request', ['email' => $user->email]));

        $this->get(route('password.request', ['email' => $user->email]))
            ->assertInertia(fn ($page) => $page->component('auth/forgot-password')->where('email', $user->email));

        return true;
    });

    // Older than the 15 minute limit (step 7).
    $this->travel(16)->minutes();
    $this->post(route('password.email'), ['email' => $user->email]);
    $token = Notification::sent($user, ResetPassword::class)->last()->token;
    $this->travel(16)->minutes();

    $this->get(route('password.reset', ['token' => $token, 'email' => $user->email]))
        ->assertRedirect(route('password.request', ['email' => $user->email]));
});

test('password can be reset with valid token', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
        $response = $this->post(route('password.update'), [
            'token' => $notification->token,
            'email' => $user->email,
            'password' => 'password',
            'password_confirmation' => 'password',
        ]);

        // Signed in straight away after a reset (AUTH-05 feedback).
        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('home'));
        $this->assertAuthenticatedAs($user);

        return true;
    });
});

test('password cannot be reset with invalid token', function () {
    $user = User::factory()->create();

    $response = $this->post(route('password.update'), [
        'token' => 'invalid-token',
        'email' => $user->email,
        'password' => 'newpassword123',
        'password_confirmation' => 'newpassword123',
    ]);

    $response->assertSessionHasErrors('email');
});

test('users with two-factor still sign in themselves after a reset', function () {
    Notification::fake();

    $user = User::factory()->withTwoFactor()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
        $this->post(route('password.update'), [
            'token' => $notification->token,
            'email' => $user->email,
            'password' => 'password',
            'password_confirmation' => 'password',
        ])->assertRedirect(route('login'));
        $this->assertGuest();

        return true;
    });
});

test('asking for a reset link answers the same whether or not the account exists', function () {
    $known = User::factory()->create();

    $this->post(route('password.email'), ['email' => $known->email])->assertSessionHasNoErrors();
    $forKnown = session('inertia.flash_data.toast');

    $this->post(route('password.email'), ['email' => 'nobody@example.com'])->assertSessionHasNoErrors();

    expect(session('inertia.flash_data.toast'))->toEqual($forKnown)
        ->and($forKnown['type'])->toBe('success');
});

test('asking twice within a minute for the same account says to wait', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);
    $this->post(route('password.email'), ['email' => $user->email])
        ->assertInertiaFlash('toast.type', 'warning');

    Notification::assertSentToTimes($user, ResetPassword::class, 1);

    // The wait is per account and ends after a minute.
    $this->travel(61)->seconds();
    $this->post(route('password.email'), ['email' => $user->email])
        ->assertInertiaFlash('toast.type', 'success');
});
