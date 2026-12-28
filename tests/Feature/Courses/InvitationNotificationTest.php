<?php

use App\Models\User;
use App\Modules\Courses\Actions\CreateInvitation;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Notifications\Notifications\InvitationNotification;
use Illuminate\Auth\Events\Verified;
use Tests\Support\Classroom;

test('an invitation to an existing account also appears in its notifications', function () {
    $class = Classroom::make();
    $user = User::factory()->create(['email' => 'has-account@example.com']);

    $invitation = $class->run(fn () => app(CreateInvitation::class)->handle('has-account@example.com', 'ta', $class->section, $class->instructor->id));

    expect($user->notifications()->count())->toBe(1)
        ->and($user->notifications()->first()->data)->toMatchArray([
            'kind' => 'invitation',
            'invitation_id' => $invitation->id,
            'url' => route('invitations.show', ['invitation' => $invitation->id]),
        ]);
});

test('an invitation sent before the account existed appears once the email is verified, only once', function () {
    $class = Classroom::make();
    $class->run(fn () => app(CreateInvitation::class)->handle('new-person@example.com', 'student', $class->section, $class->instructor->id));

    $user = User::factory()->create(['email' => 'new-person@example.com']);
    event(new Verified($user));
    event(new Verified($user));

    expect($user->notifications()->where('type', InvitationNotification::class)->count())->toBe(1);
});

test('the bell link opens and accepts the invitation only for its own email', function () {
    $class = Classroom::make();
    $invitee = User::factory()->create(['email' => 'invitee@example.com']);
    $other = User::factory()->create();
    $invitation = $class->run(fn () => app(CreateInvitation::class)->handle('invitee@example.com', 'ta', $class->section, $class->instructor->id));

    $this->actingAs($other)->get(route('invitations.show', ['invitation' => $invitation->id]))->assertNotFound();

    $this->actingAs($invitee)->get(route('invitations.show', ['invitation' => $invitation->id]))
        ->assertInertia(fn ($page) => $page->component('invite/show')
            ->where('acceptUrl', route('invitations.accept', ['invitation' => $invitation->id])));

    $this->actingAs($invitee)->post(route('invitations.accept', ['invitation' => $invitation->id]))->assertRedirect();

    expect($class->run(fn () => Invitation::query()->find($invitation->id)->accepted_at))->not->toBeNull();
});

test('the bell panel gets the newest notifications and the unread count', function () {
    $class = Classroom::make();
    $user = User::factory()->create(['email' => 'panel@example.com']);
    $class->run(fn () => app(CreateInvitation::class)->handle('panel@example.com', 'ta', $class->section, $class->instructor->id));

    $this->actingAs($user)->getJson(route('notifications.recent'))
        ->assertOk()
        ->assertJsonPath('unread', 1)
        ->assertJsonPath('items.0.kind', 'invitation')
        ->assertJsonCount(1, 'items');
});

test('someone already signed in when invited before having an account still gets it in the bell', function () {
    $class = Classroom::make();
    $class->run(fn () => app(CreateInvitation::class)->handle('signed-in@example.com', 'ta', $class->section, $class->instructor->id));
    // Account made after the invite, and a session that never fires Login again.
    $user = User::factory()->create(['email' => 'signed-in@example.com']);

    $this->actingAs($user)->get('/my-work')
        ->assertInertia(fn ($page) => $page->where('unreadNotifications', 1));

    expect($user->notifications()->count())->toBe(1);
});
