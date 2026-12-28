<?php

use Tests\Support\Classroom;

test('saving a rubric makes the work worth the total of its criteria', function () {
    $class = Classroom::make();
    $class->run(fn () => $class->assignment->update(['max_points' => 10]));

    $this->actingAs($class->instructor)
        ->put($class->url("assignments/{$class->assignment->id}/rubric"), ['criteria' => [
            ['title' => 'Content', 'points' => 20],
            ['title' => 'Presentation', 'points' => 10],
        ]])
        ->assertRedirect();

    expect((float) $class->run(fn () => $class->assignment->fresh()->max_points))->toBe(30.0);
});

test('the edit form cannot set points other than the rubric total', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)
        ->put($class->url("assignments/{$class->assignment->id}/rubric"), ['criteria' => [['title' => 'Content', 'points' => 20]]]);

    $this->actingAs($class->instructor)
        ->put($class->url("assignments/{$class->assignment->id}"), [
            'title' => 'Still the same work',
            'max_points' => 5,
            'targets' => [['section_id' => $class->section->id]],
        ]);

    expect((float) $class->run(fn () => $class->assignment->fresh()->max_points))->toBe(20.0);
});
