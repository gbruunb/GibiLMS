<?php

use App\Models\User;
use App\Modules\Integrations\Actions\SignInWithGoogle;
use App\Modules\Integrations\Models\GoogleAccount;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;

test('a known Google account signs its user in', function () {
    $user = User::factory()->create();
    GoogleAccount::query()->create(['user_id' => $user->id, 'google_sub' => 'sub-1', 'email' => 'g@example.com']);

    expect(app(SignInWithGoogle::class)->handle('sub-1', 'other@example.com', true, 'A', 'B')->id)->toBe($user->id);
});

test('matching emails link automatically only when both sides are verified', function () {
    $verified = User::factory()->create(['email' => 'v@example.com']);
    $unverified = User::factory()->unverified()->create(['email' => 'u@example.com']);

    expect(app(SignInWithGoogle::class)->handle('sub-v', 'v@example.com', true, null, null)->id)->toBe($verified->id);
    expect(fn () => app(SignInWithGoogle::class)->handle('sub-u', 'u@example.com', true, null, null))->toThrow(ValidationException::class);
    expect(fn () => app(SignInWithGoogle::class)->handle('sub-x', 'v@example.com', false, null, null))->toThrow(ValidationException::class);
});

test('a new verified Google email creates a verified account', function () {
    $user = app(SignInWithGoogle::class)->handle('sub-new', 'new@example.com', true, 'สมชาย', 'ใจดี');

    expect($user->email_verified_at)->not->toBeNull()
        ->and($user->first_name)->toBe('สมชาย')
        ->and($user->password)->toBeNull()
        ->and($user->googleAccount->google_sub)->toBe('sub-new');
});

test('the callback signs the user in', function () {
    $google = (new SocialiteUser)->setRaw(['email_verified' => true, 'given_name' => 'Ann', 'family_name' => 'Lee'])->map(['id' => 'sub-cb', 'email' => 'cb@example.com']);
    Socialite::shouldReceive('driver->user')->andReturn($google);

    $this->get(route('google.callback'))->assertRedirect(route('home'));
    $this->assertAuthenticated();
});

test('changing the password signs out other devices', function () {
    $user = User::factory()->create();
    DB::table('sessions')->insert(['id' => 'other-device', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);

    $this->actingAs($user)->withSession(['auth.password_confirmed_at' => time()])
        ->put(route('user-password.update'), ['current_password' => 'password', 'password' => 'new-Password-123!', 'password_confirmation' => 'new-Password-123!'])
        ->assertSessionHasNoErrors();

    expect(DB::table('sessions')->where('id', 'other-device')->exists())->toBeFalse();
});
