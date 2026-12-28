<?php

use App\Models\User;
use App\Modules\Integrations\Models\GoogleAccount;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Support\NotificationPreferences;
use Tests\Support\Classroom;

/*
 * Routes outside an institution that had no test of their own (Phase 10.8):
 * each is checked for what it does and for who may not use it.
 */

test('a join link shows the section to join, and an unknown code says so', function () {
    $class = Classroom::make();
    $code = $class->run(fn () => $class->section->fresh()->join_code);
    $this->actingAs(User::factory()->create());

    $this->get("/join/{$code}")->assertInertia(fn ($p) => $p
        ->component('join/confirm')
        ->where('section.name', $class->section->name));
    $this->get('/join/NOPE1234')->assertInertia(fn ($p) => $p->where('section', null));
});

test('a join link needs a signed-in person (the 401 page, D3)', function () {
    $this->get('/join/ANYCODE1')->assertStatus(401);
});

test('marking all notifications read clears the count for that person only', function () {
    $class = Classroom::make();
    foreach ([$class->student, $class->instructor] as $user) {
        $user->notifications()->create(['id' => (string) Str::uuid(), 'type' => 'test', 'data' => ['kind' => 'announcement']]);
    }

    $this->actingAs($class->student)->post('/notifications/read-all')->assertRedirect();

    expect($class->student->unreadNotifications()->count())->toBe(0)
        ->and($class->instructor->unreadNotifications()->count())->toBe(1);
});

test('notification settings are shown and saved per channel, and nonsense is refused', function () {
    $user = User::factory()->create();
    $this->actingAs($user);

    $this->get('/settings/notifications')->assertInertia(fn ($p) => $p->component('settings/notifications')->has('preferences'));

    $this->put('/settings/notifications', ['in_app' => 'instant', 'email' => 'digest', 'push' => 'off'])->assertRedirect();
    $prefs = app(NotificationPreferences::class);
    expect($prefs->mode($user, null, NotificationChannel::Email))->toBe(NotificationMode::Digest)
        ->and($prefs->mode($user, null, NotificationChannel::Push))->toBe(NotificationMode::Off);

    $this->put('/settings/notifications', ['in_app' => 'loud', 'email' => 'digest', 'push' => 'off'])->assertSessionHasErrors('in_app');
});

test('the language is saved on the account, and only supported languages are taken', function () {
    $user = User::factory()->create(['locale' => 'en']);
    $this->actingAs($user);

    $this->patch('/settings/locale', ['locale' => 'th'])->assertRedirect();
    expect($user->fresh()->locale)->toBe('th');

    $this->patch('/settings/locale', ['locale' => 'fr'])->assertSessionHasErrors('locale');
    expect($user->fresh()->locale)->toBe('th');
});

test('signing out other devices asks for the password first', function () {
    $this->actingAs(User::factory()->create())->post('/settings/sessions/logout-others')
        ->assertRedirect(route('password.confirm'));

    $this->withSession(['auth.password_confirmed_at' => time()])->post('/settings/sessions/logout-others')
        ->assertRedirect()
        ->assertInertiaFlash('toast.type', 'success');
});

test('disconnecting Google needs another way to sign in', function () {
    $withPassword = User::factory()->create();
    GoogleAccount::query()->create(['user_id' => $withPassword->id, 'google_sub' => 'g-1', 'email' => $withPassword->email]);

    $this->actingAs($withPassword)->delete('/settings/google')->assertRedirect();
    expect(GoogleAccount::query()->where('user_id', $withPassword->id)->exists())->toBeFalse();

    $googleOnly = User::factory()->create(['password' => null]);
    GoogleAccount::query()->create(['user_id' => $googleOnly->id, 'google_sub' => 'g-2', 'email' => $googleOnly->email]);

    $this->actingAs($googleOnly)->delete('/settings/google')->assertInertiaFlash('toast.type', 'error');
    expect(GoogleAccount::query()->where('user_id', $googleOnly->id)->exists())->toBeTrue();
});

test('signing in and connecting with Google go to Google', function () {
    config(['services.google' => ['client_id' => 'id', 'client_secret' => 'secret', 'redirect' => 'http://localhost/auth/google/callback']]);

    expect($this->get('/auth/google/redirect')->headers->get('Location'))->toStartWith('https://accounts.google.com/');

    $this->actingAs(User::factory()->create());
    expect($this->get('/settings/google/connect')->headers->get('Location'))->toStartWith('https://accounts.google.com/');
    expect(session('google.connect'))->toBeTrue();
});

test('the passkey endpoints file points password managers to the settings page', function () {
    $this->getJson('/.well-known/passkey-endpoints')->assertOk()->assertJsonStructure(['enroll', 'manage']);
});
