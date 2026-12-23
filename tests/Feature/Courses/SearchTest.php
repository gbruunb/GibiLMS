<?php

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\Classroom;

test('search finds Thai text inside words across the user\'s courses only (SRCH-1)', function () {
    $mine = Classroom::make();
    $other = Classroom::make();
    $mine->run(fn () => $mine->assignment->update(['title' => 'แบบฝึกหัดการเขียนโปรแกรม']));
    $other->run(fn () => $other->assignment->update(['title' => 'แบบฝึกหัดของที่อื่น']));

    $this->actingAs($mine->student)->get('/search?q='.rawurlencode('ฝึกหัด'))
        ->assertInertia(fn (Assert $page) => $page->component('search')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->has('results.assignments', 1)
                ->where('results.assignments.0.title', 'แบบฝึกหัดการเขียนโปรแกรม')));
});

test('students do not find drafts; staff do', function () {
    $class = Classroom::make();
    $class->run(function () use ($class) {
        $draft = Assignment::factory()->create(['course_id' => $class->course->id, 'title' => 'Secret draft']);
        AssignmentSection::factory()->create(['assignment_id' => $draft->id, 'section_id' => $class->section->id, 'status' => PublishStatus::Draft]);
    });

    $count = fn ($user) => $this->actingAs($user)->get('/search?q=Secret')->inertiaProps('results.assignments');

    $this->actingAs($class->student)->get('/search?q=Secret')
        ->assertInertia(fn (Assert $p) => $p->loadDeferredProps(fn (Assert $r) => $r->has('results.assignments', 0)));
    $this->actingAs($class->ta)->get('/search?q=Secret')
        ->assertInertia(fn (Assert $p) => $p->loadDeferredProps(fn (Assert $r) => $r->has('results.assignments', 1)));

    unset($count);
});
