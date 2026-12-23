<?php

use App\Models\User;
use Tests\Support\Classroom;

test('guests get the 401 page', function () {
    $this->get(route('my-work'))->assertUnauthorized();
});

test('accounts without an institution only reach the join page', function () {
    $this->actingAs(User::factory()->create())->get(route('my-work'))->assertRedirect(route('join.show'));
});

test('members can open my work', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->get(route('my-work'))->assertOk();
});
