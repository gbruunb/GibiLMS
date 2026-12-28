<?php

use App\Models\User;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Courses\Models\Comment;
use App\Modules\Courses\Models\CourseModule;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Courses\Models\Section;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Grading\Models\GradeScale;
use Tests\Support\Classroom;

/*
 * Routes inside an institution that had no test of their own (Phase 10.8):
 * each is checked for what it does and for who may not use it.
 */

function post(Classroom $class, string $kind = 'announcement'): Announcement
{
    return $class->run(fn () => Announcement::query()->create(['section_id' => $class->section->id, 'author_id' => $class->instructor->id, 'kind' => $kind, 'body' => 'Hello']));
}

test('an institution admin invites another admin; a teacher cannot', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)->post($class->url('admin/admins'), ['email' => 'new-admin@example.test'])->assertForbidden();

    $this->actingAs($class->admin)->post($class->url('admin/admins'), ['email' => 'new-admin@example.test'])->assertRedirect();
    expect($class->run(fn () => Invitation::query()->where('email', 'new-admin@example.test')->where('role', 'institution_admin')->exists()))->toBeTrue();

    $this->post($class->url('admin/admins'), ['email' => 'not-an-email'])->assertSessionHasErrors('email');
});

test('staff pin and unpin an announcement; a student cannot', function () {
    $class = Classroom::make();
    $announcement = post($class);

    $this->actingAs($class->student)->patch($class->url("announcements/{$announcement->id}"), ['pinned' => true])->assertNotFound();

    $this->actingAs($class->instructor)->patch($class->url("announcements/{$announcement->id}"), ['pinned' => true])->assertRedirect();
    expect($class->run(fn () => $announcement->fresh()->pinned_at))->not->toBeNull();

    $this->patch($class->url("announcements/{$announcement->id}"), ['pinned' => false]);
    expect($class->run(fn () => $announcement->fresh()->pinned_at))->toBeNull();
});

test('a post is deleted by staff; a student cannot delete the teacher\'s post', function () {
    $class = Classroom::make();
    $announcement = post($class);

    $this->actingAs($class->student)->delete($class->url("announcements/{$announcement->id}"))->assertNotFound();
    $this->actingAs($class->instructor)->delete($class->url("announcements/{$announcement->id}"))->assertRedirect();

    expect($class->run(fn () => Announcement::query()->whereKey($announcement->id)->exists()))->toBeFalse();
});

test('a reply in a thread is deleted by its author or staff, not by a classmate', function () {
    $class = Classroom::make();
    $classmate = User::factory()->create();
    Classroom::member($class->institution, $classmate);
    $class->run(fn () => Classroom::enroll($class->section, $classmate, EnrollmentRole::Student));
    $thread = post($class, 'discussion');
    $reply = fn () => $class->run(fn () => Comment::query()->create(['commentable_type' => $thread->getMorphClass(), 'commentable_id' => $thread->id, 'author_id' => $class->student->id, 'visibility' => 'public', 'body' => 'Hi']));

    $first = $reply();
    $this->actingAs($classmate)->deleteJson($class->url("replies/{$first->id}"))->assertForbidden();
    $this->actingAs($class->student)->deleteJson($class->url("replies/{$first->id}"))->assertOk();

    $second = $reply();
    $this->actingAs($class->ta)->deleteJson($class->url("replies/{$second->id}"))->assertOk();

    expect($class->run(fn () => Comment::query()->count()))->toBe(0);
});

test('the new assignment and new quiz pages open for staff only', function () {
    $class = Classroom::make();
    $course = $class->course->id;

    $this->actingAs($class->instructor)->get($class->url("courses/{$course}/assignments/create"))->assertInertia(fn ($p) => $p->component('assignments/edit')->where('assignment', null));
    $this->get($class->url("courses/{$course}/quizzes/create"))->assertOk();

    $this->actingAs($class->student)->get($class->url("courses/{$course}/assignments/create"))->assertForbidden();
    $this->get($class->url("courses/{$course}/quizzes/create"))->assertForbidden();
});

test('quiz settings are edited and saved by staff only', function () {
    $class = Classroom::make();
    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/quizzes"), ['title' => 'Quiz A', 'max_attempts' => 1, 'reveal_mode' => 'after_submit', 'targets' => []]);
    $quiz = $class->run(fn () => Assignment::query()->where('title', 'Quiz A')->sole());

    $this->get($class->url("quizzes/{$quiz->id}/edit"))->assertOk();
    $this->put($class->url("quizzes/{$quiz->id}"), ['title' => 'Quiz A2', 'max_attempts' => 3, 'reveal_mode' => 'manual', 'targets' => []])->assertRedirect();
    expect($class->run(fn () => $quiz->fresh()->title))->toBe('Quiz A2');

    $this->put($class->url("quizzes/{$quiz->id}"), ['title' => 'X', 'max_attempts' => 99, 'reveal_mode' => 'manual'])->assertSessionHasErrors('max_attempts');

    $this->actingAs($class->student)->get($class->url("quizzes/{$quiz->id}/edit"))->assertForbidden();
    $this->put($class->url("quizzes/{$quiz->id}"), ['title' => 'Hacked', 'max_attempts' => 1, 'reveal_mode' => 'manual'])->assertForbidden();
});

test('staff add units and reorder them; a student cannot', function () {
    $class = Classroom::make();
    $course = $class->course->id;

    $this->actingAs($class->instructor)->post($class->url("courses/{$course}/modules"), ['title' => 'Week 1'])->assertRedirect();
    $this->post($class->url("courses/{$course}/modules"), ['title' => 'Week 2']);
    [$one, $two] = $class->run(fn () => CourseModule::query()->orderBy('position')->pluck('id')->all());

    $this->put($class->url("courses/{$course}/order"), ['modules' => [$two, $one]])->assertRedirect();
    expect($class->run(fn () => CourseModule::query()->orderBy('position')->pluck('title')->all()))->toBe(['Week 2', 'Week 1']);

    $this->actingAs($class->student)->post($class->url("courses/{$course}/modules"), ['title' => 'Mine'])->assertForbidden();
    $this->put($class->url("courses/{$course}/order"), ['modules' => [$one, $two]])->assertForbidden();
});

test('the grade scale is saved by staff, with distinct letters', function () {
    $class = Classroom::make();
    $url = $class->url("courses/{$class->course->id}/scale");

    $this->actingAs($class->instructor)->put($url, ['scale' => [['letter' => 'A', 'min_percent' => 80], ['letter' => 'B', 'min_percent' => 70]]])->assertRedirect();
    expect($class->run(fn () => GradeScale::query()->orderByDesc('min_percent')->pluck('letter')->all()))->toBe(['A', 'B']);

    $this->put($url, ['scale' => [['letter' => 'A', 'min_percent' => 80], ['letter' => 'A', 'min_percent' => 70]]])->assertSessionHasErrors('scale.0.letter');
    $this->actingAs($class->student)->put($url, ['scale' => []])->assertForbidden();
});

test('any teacher of the course adds a section and teaches it; a student cannot', function () {
    $class = Classroom::make();
    $url = $class->url("courses/{$class->course->id}/sections");

    $this->actingAs($class->instructor)->post($url, ['name' => 'Sec 2'])->assertRedirect();
    $section = $class->run(fn () => Section::query()->where('name', 'Sec 2')->sole());
    expect($class->run(fn () => app(SectionRoles::class)->role($class->instructor, $section->id)))->toBe(EnrollmentRole::Instructor);

    $this->actingAs($class->student)->post($url, ['name' => 'Mine'])->assertForbidden();
});

test('grading rules are changed by staff only', function () {
    $class = Classroom::make();
    $url = $class->url("courses/{$class->course->id}/settings");

    $this->actingAs($class->instructor)->patch($url, ['count_missing_as_zero' => true])->assertRedirect();
    expect($class->run(fn () => $class->course->fresh()->countsMissingAsZero()))->toBeTrue();

    $this->actingAs($class->student)->patch($url, ['count_missing_as_zero' => false])->assertForbidden();
});

test('staff send a private comment on a student\'s work; another student cannot reach it', function () {
    $class = Classroom::make();
    $classmate = User::factory()->create();
    Classroom::member($class->institution, $classmate);
    $class->run(fn () => Classroom::enroll($class->section, $classmate, EnrollmentRole::Student));
    $url = $class->url("submissions/{$class->submission->id}/comments");

    $this->actingAs($class->instructor)->post($url, ['body' => 'Good start'])->assertRedirect();
    expect($class->run(fn () => $class->submission->comments()->value('visibility')))->toBe('private');

    $this->actingAs($classmate)->post($url, ['body' => 'Peek'])->assertNotFound();
    $this->actingAs($class->instructor)->post($url, ['body' => ''])->assertSessionHasErrors('body');
});
