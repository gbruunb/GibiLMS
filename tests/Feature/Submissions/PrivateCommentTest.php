<?php

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Comment;
use App\Modules\Submissions\Models\Submission;
use Tests\Support\Classroom;

test('a student comments privately before opening or submitting, even after the assignment closes', function () {
    $class = Classroom::make();
    $class->run(function () use ($class) {
        $class->submission->delete();
        $class->assignmentSection->update(['publish_at' => now()->subDays(3), 'due_at' => now()->subDays(2), 'closes_at' => now()->subDay()]);
    });

    $this->actingAs($class->student)
        ->post($class->url("assignments/{$class->assignmentSection->id}/private-comments"), ['body' => ' ขอส่งช้า 1 วัน '])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    [$comment, $owner] = $class->run(function () {
        $comment = Comment::query()->sole();

        return [$comment, $comment->commentable instanceof Submission ? $comment->commentable->user_id : null];
    });
    expect($comment->visibility)->toBe('private')
        ->and($comment->body)->toBe('ขอส่งช้า 1 วัน')
        ->and($owner)->toBe($class->student->id);

    $this->get($class->url("assignments/{$class->assignmentSection->id}"))
        ->assertInertia(fn ($page) => $page->where('privateComments.0.body', 'ขอส่งช้า 1 วัน'));

    $this->actingAs($class->instructor)
        ->get($class->url("submissions/{$comment->commentable_id}/grade"))
        ->assertInertia(fn ($page) => $page->where('comments.0.body', 'ขอส่งช้า 1 วัน'));
});

test('only students of the section can comment privately, and an empty comment is refused', function () {
    $class = Classroom::make();
    $url = $class->url("assignments/{$class->assignmentSection->id}/private-comments");

    $this->actingAs($class->student)->post($url, ['body' => ''])->assertSessionHasErrors('body');

    $this->actingAs($class->instructor)->post($url, ['body' => 'x'])->assertNotFound();

    $outsider = User::factory()->create();
    Classroom::member($class->institution, $outsider);
    $this->actingAs($outsider)->post($url, ['body' => 'x'])->assertNotFound();

    $other = User::factory()->create();
    Classroom::member($class->institution, $other);
    $class->run(fn () => Classroom::enroll($class->section, $other, EnrollmentRole::Student));
    $this->actingAs($other)->post($url, ['body' => 'mine'])->assertRedirect();

    // Each student talks in their own thread: the first student does not see it.
    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignmentSection->id}"))
        ->assertInertia(fn ($page) => $page->where('privateComments', []));
});
