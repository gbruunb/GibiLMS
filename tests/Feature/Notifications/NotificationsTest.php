<?php

use App\Models\User;
use App\Modules\Assignments\Actions\PublishToSections;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Announcement;
use App\Modules\Integrations\Contracts\EmailSender;
use App\Modules\Notifications\Actions\SendDailyDigests;
use App\Modules\Notifications\Actions\SendDueReminders;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Support\NotificationPreferences;
use Illuminate\Support\Facades\DB;
use Tests\Support\Classroom;

function emails(string $template): array
{
    return array_values(array_filter(app(EmailSender::class)->sent, fn ($m) => $m->template === $template));
}

function publishNew(Classroom $class, array $dates = []): void
{
    $class->run(function () use ($class, $dates) {
        $a = Assignment::factory()->create(['course_id' => $class->course->id, 'title' => 'New lab']);
        app(PublishToSections::class)->handle($a, [['section_id' => $class->section->id, ...$dates]]);
    });
}

test('every assignment email carries due_at, even without a due date, so FastUNB never rejects it', function () {
    $class = Classroom::make();
    publishNew($class);

    $mail = emails('assignment_new');
    expect($mail)->toHaveCount(1)
        ->and($mail[0]->variables['due_at'])->toBe(__('No due date'));
});

test('publishing notifies students in the app and by email with a direct link (NTF-1)', function () {
    $class = Classroom::make();
    publishNew($class, ['due_at' => now()->addDays(2)->toIso8601String()]);

    $notification = $class->student->notifications()->first();
    expect($notification->data['title'])->toBe('New lab')
        ->and($notification->data['course'])->toContain($class->course->code)
        ->and($notification->data['url'])->toContain('/assignments/');

    $mail = emails('assignment_new');
    expect($mail)->toHaveCount(1)
        ->and($mail[0]->email)->toBe($class->student->email)
        ->and($mail[0]->variables)->toHaveKeys(['course_name', 'assignment_title', 'due_at', 'assignment_url', 'institution_name']);

    // Staff are not notified about their own publishing.
    expect($class->instructor->notifications()->count())->toBe(0);
});

test('muting a course stops its bell notifications and emails; unmuting brings them back (NTF-3)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->patch($class->url("sections/{$class->section->id}/notifications"), ['muted' => true])->assertRedirect();

    publishNew($class);

    expect(emails('assignment_new'))->toHaveCount(0)
        ->and($class->student->notifications()->count())->toBe(0);

    $this->actingAs($class->student)->patch($class->url("sections/{$class->section->id}/notifications"), ['muted' => false]);

    publishNew($class);

    expect(emails('assignment_new'))->toHaveCount(1)
        ->and($class->student->notifications()->count())->toBe(1);
});

test('due reminders go only to students who have not submitted, once (NTF-2)', function () {
    $class = Classroom::make();
    $other = User::factory()->create();
    Classroom::member($class->institution, $other);
    Classroom::enroll($class->section, $other, EnrollmentRole::Student);
    $class->run(fn () => $class->assignmentSection->fresh()->update(['due_at' => now()->addHours(23)->addMinutes(30)]));
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'done']);

    expect(app(SendDueReminders::class)->handle())->toBe(1);
    expect(app(SendDueReminders::class)->handle())->toBe(0);

    expect(emails('assignment_due'))->toHaveCount(1)->and(emails('assignment_due')[0]->email)->toBe($other->email);
});

test('the grades email has no score in it (MAIL-8)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'x']);
    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 17.25]);
    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]]);

    $mail = emails('grades_released');
    expect($mail)->toHaveCount(1)
        ->and(array_keys($mail[0]->variables))->not->toContain('points')
        ->and(json_encode($mail[0]->variables))->not->toContain('17.25');
});

test('a return for revision emails the student (spec template)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'x']);
    $this->actingAs($class->instructor)->post($class->url("submissions/{$class->submission->id}/return"), ['due_at' => now()->addDays(2)->toIso8601String()]);

    expect(emails('assignment_returned'))->toHaveCount(1);
});

test('digest users get one summary email instead of instant ones (P8)', function () {
    $class = Classroom::make();
    app(NotificationPreferences::class)->set($class->student, null, null, NotificationChannel::Email, NotificationMode::Digest);

    publishNew($class);
    expect(emails('assignment_new'))->toHaveCount(0);

    expect(app(SendDailyDigests::class)->handle())->toBe(1);
    expect(emails('daily_digest')[0]->variables['items'])->toContain('New lab');
});

test('opening a notification marks it read and goes to the work', function () {
    $class = Classroom::make();
    publishNew($class);
    $notification = $class->student->notifications()->first();

    $this->actingAs($class->student)->get("/notifications/{$notification->id}")->assertRedirect($notification->data['url']);
    expect($notification->fresh()->read_at)->not->toBeNull();
});

test('staff announcements can be pinned; students only start discussions (ANN-1)', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)->post($class->url("sections/{$class->section->id}/announcements"), ['body' => 'Exam moved', 'kind' => 'announcement', 'pinned' => true])->assertRedirect();
    $this->actingAs($class->student)->post($class->url("sections/{$class->section->id}/announcements"), ['body' => 'Can I pin?', 'kind' => 'announcement', 'pinned' => true])->assertRedirect();

    $class->run(function () {
        expect(Announcement::query()->where('body', 'Exam moved')->first())->kind->toBe('announcement')->pinned_at->not->toBeNull();
        expect(Announcement::query()->where('body', 'Can I pin?')->first())->kind->toBe('discussion')->pinned_at->toBeNull();
    });

    expect($class->student->notifications()->where('data->kind', 'announcement')->count())->toBe(1);
});

test('push subscriptions are stored per user', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->postJson('/push-subscriptions', ['endpoint' => 'https://fcm.googleapis.com/fcm/send/abc', 'keys' => ['p256dh' => 'k', 'auth' => 'a']])->assertCreated();

    expect(DB::table('push_subscriptions')->where('user_id', $class->student->id)->count())->toBe(1);
});
