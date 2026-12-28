<?php

use Tests\Support\Classroom;

test('a page of the previous account reached with Back goes home instead of an error page', function () {
    $class = Classroom::make();
    $gradebook = $class->url("courses/{$class->course->id}/gradebook");

    // Typed or linked directly: the 403 page, as before (UAT-TEN-05).
    $this->actingAs($class->student)->get($gradebook)->assertForbidden();

    // Back in a tab whose account changed (resources/js/lib/account-sync.ts).
    $this->actingAs($class->student)
        ->withHeaders(['X-Account-Changed' => '1'])
        ->get($gradebook)
        ->assertRedirect(route('home'))
        ->assertInertiaFlash('toast.type', 'warning');
});
