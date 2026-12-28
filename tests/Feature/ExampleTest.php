<?php

use App\Models\User;
use Tests\Support\Classroom;

test('home sends guests to the login page', function () {
    $this->get(route('home'))->assertRedirect(route('login'));
});

test('home sends a user without an institution to my work, which offers joining', function () {
    $this->actingAs(User::factory()->create())->get(route('home'))->assertRedirect(route('my-work'));
});

test('home sends members to my work', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->get(route('home'))->assertRedirect(route('my-work'));
});
