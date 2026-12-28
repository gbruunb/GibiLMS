<?php

use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Section;
use App\Support\Tenancy\Tenancy;
use Tests\Support\Classroom;

test('the owner archives a course: it leaves My work and joining, and can come back', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->post($class->url("courses/{$class->course->id}/archive"))->assertForbidden();
    $this->actingAs($class->ta)->post($class->url("courses/{$class->course->id}/archive"))->assertForbidden();

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/archive"))->assertRedirect();
    expect($class->run(fn () => Section::query()->whereNull('archived_at')->count()))->toBe(0);
    $this->get($class->url("courses/{$class->course->id}"))->assertInertia(fn ($p) => $p->where('archived', true));
    $this->actingAs($class->student)->get($class->url('courses'))->assertInertia(fn ($p) => $p->loadDeferredProps(fn ($r) => $r->where('courses.0.archived', true)));

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/unarchive"))->assertRedirect();
    expect($class->run(fn () => Section::query()->whereNotNull('archived_at')->count()))->toBe(0);
});

test('a course with students or work cannot be deleted', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)->get($class->url("courses/{$class->course->id}"))->assertInertia(fn ($p) => $p->where('deletable', false));
    $this->delete($class->url("courses/{$class->course->id}"))->assertRedirect();

    expect(Tenancy::run($class->institution, fn () => Course::query()->whereKey($class->course->id)->exists()))->toBeTrue();
});

test('an empty course is deleted with its sections, by its owner only', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url('courses'), ['code' => 'TMP1', 'title' => 'Made by mistake', 'section_name' => 'A']);
    $course = Tenancy::run($class->institution, fn () => Course::query()->where('code', 'TMP1')->sole());

    $this->actingAs($class->instructor)->delete($class->url("courses/{$course->id}"))->assertNotFound();

    $this->actingAs($class->student)->get($class->url("courses/{$course->id}"))->assertInertia(fn ($p) => $p->where('deletable', true));
    $this->delete($class->url("courses/{$course->id}"))->assertRedirect($class->url('courses'));

    Tenancy::run($class->institution, function () use ($course) {
        expect(Course::query()->whereKey($course->id)->exists())->toBeFalse()
            ->and(Section::query()->where('course_id', $course->id)->exists())->toBeFalse();
    });
});
