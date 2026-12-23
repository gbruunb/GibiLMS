<?php

use App\Modules\Assignments\Actions\PublishScheduledAssignments;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Events\AssignmentPublished;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Actions\CreateSection;
use Illuminate\Support\Facades\Event;
use Tests\Support\Classroom;

test('one assignment is published to several sections with different due dates (CNT-2)', function () {
    Event::fake([AssignmentPublished::class]);
    $class = Classroom::make();
    $second = $class->run(fn () => app(CreateSection::class)->handle($class->course, 'Sec 2', $class->instructor));

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/assignments"), [
        'title' => 'Lab 1',
        'max_points' => 10,
        'targets' => [
            ['section_id' => $class->section->id, 'due_at' => now()->addDays(3)->toIso8601String()],
            ['section_id' => $second->id, 'due_at' => now()->addDays(5)->toIso8601String(), 'publish_at' => now()->addDay()->toIso8601String()],
        ],
    ])->assertRedirect();

    $class->run(function () use ($class, $second) {
        $assignment = Assignment::query()->where('title', 'Lab 1')->firstOrFail();
        $first = AssignmentSection::query()->where('assignment_id', $assignment->id)->where('section_id', $class->section->id)->first();
        $later = AssignmentSection::query()->where('assignment_id', $assignment->id)->where('section_id', $second->id)->first();

        expect($first->status)->toBe(PublishStatus::Published)
            ->and($later->status)->toBe(PublishStatus::Scheduled)
            ->and($first->due_at->notEqualTo($later->due_at))->toBeTrue();
    });

    Event::assertDispatchedTimes(AssignmentPublished::class, 1);

    $this->travel(2)->days();
    expect(app(PublishScheduledAssignments::class)->handle())->toBe(1);
    Event::assertDispatchedTimes(AssignmentPublished::class, 2);
});

test('students do not see drafts and cannot edit assignments', function () {
    $class = Classroom::make();
    $class->run(fn () => $class->assignmentSection->update(['status' => PublishStatus::Draft]));

    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignmentSection->id}"))->assertNotFound();
    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignment->id}/edit"))->assertForbidden();
});

test('an assignment goes back to draft only while nobody has submitted (CNT-4)', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)->post($class->url("publications/{$class->assignmentSection->id}/draft"))->assertRedirect();
    expect($class->run(fn () => $class->assignmentSection->fresh()->status))->toBe(PublishStatus::Draft);

    $class->run(fn () => $class->assignmentSection->fresh()->update(['status' => PublishStatus::Published]));
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'My answer']);

    $this->actingAs($class->instructor)->post($class->url("publications/{$class->assignmentSection->id}/draft"))->assertSessionHasErrors('status');
});
