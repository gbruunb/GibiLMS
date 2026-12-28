<?php

use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Integrations\Contracts\EmailSender;
use Illuminate\Console\Scheduling\CallbackEvent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Tests\Support\Classroom;

/*
 * The scheduler itself (Phase 10.8): each task is registered at the time the
 * design says, and `schedule:run` does the real work against the database,
 * with the real listeners, not fakes.
 */

/** @return array<string, CallbackEvent> */
function scheduled(): array
{
    return collect(app(Schedule::class)->events())->keyBy(fn ($e) => $e->description)->all();
}

test('every task is registered once, at its interval, without overlapping', function () {
    $events = scheduled();

    expect(array_map(fn ($e) => $e->expression, $events))->toBe([
        'publish-scheduled-assignments' => '* * * * *',
        'auto-submit-expired-quizzes' => '* * * * *',
        'due-reminders' => '*/15 * * * *',
        'daily-digest' => '0 18 * * *',
        'clean-up-uploads' => '0 * * * *',
        'queue-backlog-check' => '* * * * *',
    ]);
    expect($events['daily-digest']->timezone)->toBe('Asia/Bangkok');

    foreach ($events as $event) {
        expect($event->withoutOverlapping || $event->description === 'queue-backlog-check')->toBeTrue();
    }
});

test('schedule:run publishes a scheduled assignment and the students hear of it', function () {
    $class = Classroom::make();
    $as = $class->run(function () use ($class) {
        $assignment = Assignment::factory()->create(['course_id' => $class->course->id, 'title' => 'Timed lab']);

        return AssignmentSection::query()->create(['assignment_id' => $assignment->id, 'section_id' => $class->section->id, 'status' => PublishStatus::Scheduled, 'publish_at' => now()->addMinutes(30)]);
    });

    $this->artisan('schedule:run')->assertSuccessful();
    expect($class->run(fn () => $as->fresh()->status))->toBe(PublishStatus::Scheduled)
        ->and($class->student->notifications()->count())->toBe(0);

    $this->travel(31)->minutes();
    $this->artisan('schedule:run')->assertSuccessful();

    expect($class->run(fn () => $as->fresh()->status))->toBe(PublishStatus::Published)
        ->and($class->student->notifications()->first()->data['title'])->toBe('Timed lab')
        ->and(collect(app(EmailSender::class)->sent)->where('template', 'assignment_new')->pluck('email')->all())->toBe([$class->student->email]);
});

test('the daily digest goes out at 18:00 Bangkok time only', function () {
    $this->travelTo(now('Asia/Bangkok')->setTime(17, 59));
    expect(scheduled()['daily-digest']->isDue(app()))->toBeFalse();

    $this->travelTo(now('Asia/Bangkok')->setTime(18, 0));
    expect(scheduled()['daily-digest']->isDue(app()))->toBeTrue();
});

test('the admin is alerted when a job has waited more than 5 minutes', function () {
    Log::spy();
    $job = fn (int $minutesAgo) => DB::table('jobs')->insert(['queue' => 'mail', 'payload' => '{}', 'attempts' => 0, 'available_at' => now()->subMinutes($minutesAgo)->getTimestamp(), 'created_at' => now()->getTimestamp()]);

    $job(2);
    scheduled()['queue-backlog-check']->run(app());
    Log::shouldNotHaveReceived('critical');

    $job(6);
    scheduled()['queue-backlog-check']->run(app());
    Log::shouldHaveReceived('critical')->once();
});
