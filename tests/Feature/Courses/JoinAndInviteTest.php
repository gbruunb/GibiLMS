<?php

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Integrations\Contracts\EmailSender;
use App\Support\Tenancy\Tenancy;
use Tests\Support\Classroom;

function roleIn(Classroom $class, User $user): ?EnrollmentRole
{
    return $class->run(fn () => Enrollment::query()->where('section_id', $class->section->id)->where('user_id', $user->id)->first()?->role);
}

test('a join code makes the user a student and a member of the institution', function () {
    $class = Classroom::make();
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('join.store'), ['code' => strtolower($class->section->join_code)])
        ->assertRedirect(route('sections.show', ['institution' => $class->institution->slug, 'section' => $class->section->id]));

    expect(roleIn($class, $user))->toBe(EnrollmentRole::Student);
    $this->actingAs($user)->get(route('my-work'))->assertOk();
});

test('a join code never downgrades staff', function () {
    $class = Classroom::make();

    $this->actingAs($class->ta)->post(route('join.store'), ['code' => $class->section->join_code]);

    expect(roleIn($class, $class->ta))->toBe(EnrollmentRole::Ta);
});

test('a disabled or replaced code does not work', function () {
    $class = Classroom::make();
    $old = $class->section->join_code;

    $this->actingAs($class->instructor)->post($class->url("sections/{$class->section->id}/join-code"))->assertRedirect();
    $this->actingAs(User::factory()->create())->post(route('join.store'), ['code' => $old])->assertSessionHasErrors('code');

    $this->actingAs($class->instructor)->patch($class->url("sections/{$class->section->id}/join-code"), ['enabled' => false]);
    $fresh = $class->run(fn () => $class->section->fresh());
    $this->actingAs(User::factory()->create())->post(route('join.store'), ['code' => $fresh->join_code])->assertSessionHasErrors('code');
});

test('joining needs a verified email', function () {
    $class = Classroom::make();

    $this->actingAs(User::factory()->unverified()->create())
        ->post(route('join.store'), ['code' => $class->section->join_code])
        ->assertRedirect(route('verification.notice'));
});

test('staff arrive by invitation, which is emailed and accepted once', function () {
    $class = Classroom::make();
    $newTa = User::factory()->create(['email' => 'ta@example.com']);

    $this->actingAs($class->instructor)
        ->post($class->url("sections/{$class->section->id}/invitations"), ['email' => 'TA@example.com', 'role' => 'ta'])
        ->assertRedirect();

    $sent = app(EmailSender::class)->sent;
    expect($sent)->toHaveCount(1)->and($sent[0]->template)->toBe('course_invite');

    $token = str($sent[0]->variables['invite_url'])->afterLast('/')->toString();
    $this->actingAs($newTa)->post(route('invite.accept', ['token' => $token]))->assertRedirect();
    expect(roleIn($class, $newTa))->toBe(EnrollmentRole::Ta);

    $this->actingAs(User::factory()->create())->post(route('invite.accept', ['token' => $token]))->assertSessionHasErrors('token');
});

test('students cannot invite or manage members', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->post($class->url("sections/{$class->section->id}/invitations"), ['email' => 'x@example.com', 'role' => 'instructor'])->assertForbidden();
    $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}/members"))->assertForbidden();
});

test('expired invitations are refused', function () {
    $class = Classroom::make();
    $class->run(fn () => Invitation::query()->create([
        'section_id' => $class->section->id, 'email' => 'late@example.com', 'role' => 'student',
        'token_hash' => hash('sha256', 'expired-token'), 'expires_at' => now()->subDay(),
    ]));

    $this->actingAs(User::factory()->create())->post(route('invite.accept', ['token' => 'expired-token']))->assertSessionHasErrors('token');
});

test('instructors can create courses, students cannot', function () {
    $class = Classroom::make();
    $payload = ['code' => 'CS200', 'title' => 'Data Structures', 'section_name' => 'Sec 1'];

    $this->actingAs($class->student)->post($class->url('courses'), $payload)->assertForbidden();
    $this->actingAs($class->instructor)->post($class->url('courses'), $payload)->assertRedirect();

    expect(Tenancy::run($class->institution, fn () => Course::query()->where('code', 'CS200')->exists()))->toBeTrue();
});
