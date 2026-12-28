<?php

use App\Models\User;

test('confirming the password is a dialog on the page the user came from', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->from(route('my-work'))
        ->get(route('security.edit'))
        ->assertRedirect(route('password.confirm'));

    // The confirm address sends the user back and asks the page to open the dialog.
    $this->actingAs($user)
        ->withHeader('referer', route('my-work'))
        ->get(route('password.confirm'))
        ->assertRedirect(route('my-work'))
        ->assertInertiaFlash('confirmPassword.retry', route('security.edit'));
});

test('the dialog falls back to settings when there is no page to go back to', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('security.edit'));

    $this->actingAs($user)
        ->get(route('password.confirm'))
        ->assertRedirect(route('profile.edit'));
});

test('a correct password from the dialog unlocks the protected page', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson(route('password.confirm.store'), ['password' => 'password'])
        ->assertCreated();

    $this->actingAs($user)->get(route('security.edit'))->assertOk();
});

test('a wrong password from the dialog is rejected', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->postJson(route('password.confirm.store'), ['password' => 'wrong'])
        ->assertJsonValidationErrors('password');
});

test('password confirmation requires authentication', function () {
    $response = $this->get(route('password.confirm'));

    // D3: guests get the 401 page instead of a redirect.
    $response->assertUnauthorized();
});
