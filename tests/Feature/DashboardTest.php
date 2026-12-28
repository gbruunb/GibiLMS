<?php

use App\Models\User;
use Tests\Support\Classroom;

test('guests get the 401 page', function () {
    $this->get(route('my-work'))->assertUnauthorized();
});

test('accounts without an institution land on my work with a way to join (AUTH-03 feedback)', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('my-work'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('my-work')->where('memberships', []));
});

test('the old join page opens the join dialog on my work', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('join.show', ['code' => 'ABCD1234']))
        ->assertRedirect(route('my-work', ['join' => 'ABCD1234']));
});

test('members can open my work', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->get(route('my-work'))->assertOk();
});
