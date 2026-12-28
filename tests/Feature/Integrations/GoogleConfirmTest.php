<?php

use App\Models\User;
use App\Modules\Integrations\Models\GoogleAccount;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\GoogleProvider;
use Laravel\Socialite\Two\User as SocialiteUser;

/*
 * An account made with Google has no password, so the security area cannot
 * ask for one: it confirms by signing in at Google again (max_age=0), and
 * the first password needs no current password.
 */

function googleOnly(string $sub = 'sub-1'): User
{
    $user = User::factory()->create();
    $user->forceFill(['password' => null])->save();
    GoogleAccount::query()->create(['user_id' => $user->id, 'google_sub' => $sub, 'email' => 'g@example.com']);

    return $user->fresh();
}

/** Google's redirect, checking what it is asked for. */
function googleRedirect(?array $expect = null): void
{
    $provider = Mockery::mock(GoogleProvider::class);
    $provider->shouldReceive('scopes')->andReturnSelf();
    $with = $provider->shouldReceive('with')->andReturnSelf();
    if ($expect !== null) {
        $with->once()->with($expect);
    }
    $provider->shouldReceive('redirect')->andReturn(redirect('https://accounts.google.com/o/oauth2/auth'));
    Socialite::shouldReceive('driver')->with('google')->andReturn($provider);
}

function googleReturns(string $sub): void
{
    $google = (new SocialiteUser)->setRaw(['email_verified' => true])->map(['id' => $sub, 'email' => 'g@example.com']);
    Socialite::shouldReceive('driver->user')->andReturn($google);
}

test('the confirm dialog offers Google only to an account without a password', function () {
    $this->actingAs(googleOnly())->from(route('profile.edit'))->get(route('password.confirm'));
    expect(session('inertia.flash_data.confirmPassword.withGoogle'))->toBeTrue();

    $this->actingAs(User::factory()->create())->from(route('profile.edit'))->get(route('password.confirm'));
    expect(session('inertia.flash_data.confirmPassword.withGoogle'))->toBeFalse();
});

test('confirming sends the person to Google asking to sign in again, and remembers where to return', function () {
    googleRedirect(['max_age' => '0', 'prompt' => 'select_account']);

    $this->actingAs(googleOnly())->get(route('google.confirm', ['retry' => url('/settings/security?tab=1')]))
        ->assertRedirect('https://accounts.google.com/o/oauth2/auth');

    expect(session('google.confirm'))->toBe('/settings/security?tab=1');
});

test('a return address on another site is ignored', function () {
    googleRedirect();

    foreach (['https://evil.example.com/settings/security', '//evil.example.com/x', 'javascript:alert(1)'] as $retry) {
        $this->actingAs(googleOnly('sub-'.md5($retry)))->get(route('google.confirm', ['retry' => $retry]));
        expect(session('google.confirm'))->toBe('/settings/security');
    }
});

test('an account with a password, or without Google, is not sent to Google', function () {
    Socialite::shouldReceive('driver')->never();

    $this->actingAs(User::factory()->create())->get(route('google.confirm'))->assertRedirect(route('security.edit'));
});

test('the connected Google account confirms and the security page opens without a current password field', function () {
    $user = googleOnly('sub-mine');
    googleReturns('sub-mine');

    $this->actingAs($user)->withSession(['google.confirm' => '/settings/security'])
        ->get(route('google.callback'))
        ->assertRedirect('/settings/security');
    expect(session('auth.password_confirmed_at'))->not->toBeNull();

    $this->get(route('security.edit'))->assertInertia(fn (Assert $page) => $page
        ->component('settings/security')
        ->where('hasPassword', false));
});

test('another Google account does not confirm', function () {
    googleReturns('sub-someone-else');

    $this->actingAs(googleOnly('sub-mine'))->withSession(['google.confirm' => '/settings/security'])
        ->get(route('google.callback'))
        ->assertRedirect(route('profile.edit'));

    expect(session('auth.password_confirmed_at'))->toBeNull()
        ->and(session('inertia.flash_data.toast.message'))->toBe(__('That is not the Google account connected to this account.'));
});

test('the first password needs no current password; later changes still do', function () {
    $user = googleOnly();

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->from(route('security.edit'))
        ->put(route('user-password.update'), ['password' => 'a-new-Passw0rd!', 'password_confirmation' => 'a-new-Passw0rd!'])
        ->assertSessionHasNoErrors();
    expect(Hash::check('a-new-Passw0rd!', $user->fresh()->password))->toBeTrue();
    // Still signed in afterwards (the session had no password hash to clash with).
    $this->get(route('profile.edit'))->assertOk();
    $this->assertAuthenticatedAs($user);

    $this->put(route('user-password.update'), ['password' => 'other-Passw0rd!', 'password_confirmation' => 'other-Passw0rd!'])
        ->assertSessionHasErrors('current_password');
});
