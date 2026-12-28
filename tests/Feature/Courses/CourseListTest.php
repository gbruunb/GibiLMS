<?php

use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Section;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\Classroom;

test('the course list shows each course once, with all of its sections', function () {
    $class = Classroom::make();
    $class->run(fn () => $class->section->update(['name' => 'Sec 1']));
    $second = $class->run(fn () => Section::factory()->create(['course_id' => $class->course->id, 'name' => 'Sec 2']));
    Classroom::enroll($second, $class->instructor, EnrollmentRole::Instructor);
    Classroom::enroll($second, $class->ta, EnrollmentRole::Student);

    $this->actingAs($class->instructor)->get($class->url('courses'))
        ->assertInertia(fn (Assert $page) => $page->component('courses/index')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->has('courses', 1)
                ->where('courses.0.role', 'instructor')
                ->where('courses.0.sections', ['Sec 1', 'Sec 2'])));

    // A TA in one section and a student in another counts as staff for the card.
    $this->actingAs($class->ta)->get($class->url('courses'))
        ->assertInertia(fn (Assert $page) => $page
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->has('courses', 1)
                ->where('courses.0.role', 'ta')));
});

test('the course page shows the role in each section and the roster only where allowed', function () {
    $class = Classroom::make();
    $class->run(fn () => $class->section->update(['name' => 'Sec 1']));
    $second = $class->run(fn () => Section::factory()->create(['course_id' => $class->course->id, 'name' => 'Sec 2']));
    Classroom::enroll($second, $class->ta, EnrollmentRole::Student);

    $this->actingAs($class->ta)->get($class->url("courses/{$class->course->id}"))
        ->assertInertia(fn (Assert $page) => $page
            ->where('sections.0.role', 'ta')
            ->where('sections.0.canViewRoster', true)
            ->where('sections.1.role', 'student')
            ->where('sections.1.canViewRoster', false));
});

test('the course list points to courses in the other institutions of the user', function () {
    $here = Classroom::make('here-u');
    $there = Classroom::make('there-u');
    Classroom::member($there->institution, $here->student);
    Classroom::enroll($there->section, $here->student, EnrollmentRole::Student);

    $this->actingAs($here->student)->get($here->url('courses'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('elsewhere', [['slug' => 'there-u', 'name' => $there->institution->name, 'courses' => 1]]));

    // "Courses" outside an institution goes to the one used last.
    $this->actingAs($here->student)->get('/my-work')
        ->assertInertia(fn (Assert $page) => $page->where('lastInstitutionId', $here->institution->id));
});
