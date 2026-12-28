<?php

use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\Classroom;

test('opening a page still defers its slow props', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->get('/my-work')
        ->assertInertia(fn (Assert $page) => $page->missing('items'));
});

test('after a form action the page comes back with its props, not a skeleton', function () {
    $class = Classroom::make();

    // A wrong join code redirects back to My work (UAT feedback).
    $this->actingAs($class->student)
        ->withHeaders(['X-Inertia' => 'true'])
        ->from('/my-work')
        ->post('/join', ['code' => 'WRONG123'])
        ->assertRedirect();
    $this->flushHeaders();

    $this->actingAs($class->student)->get('/my-work')
        ->assertInertia(fn (Assert $page) => $page->has('items')->has('toReview'));

    // Only the page right after the action; the next visit defers again.
    $this->actingAs($class->student)->get('/my-work')
        ->assertInertia(fn (Assert $page) => $page->missing('items'));
});
