<?php

use App\Modules\Courses\Models\Enrollment;
use App\Modules\Integrations\Actions\SignInWithGoogle;
use Tests\Support\Classroom;

function auditEntries(Classroom $class): array
{
    $page = test()->actingAs($class->admin)->get($class->url('admin/audit'))->assertOk();

    return $page->viewData('page')['props']['entries'];
}

test('linking Google outside any institution still shows in each institution audit log (AUTH-07)', function () {
    $class = Classroom::make();

    app(SignInWithGoogle::class)->link($class->student, 'sub-audit', 'student.google@example.com');

    $entries = auditEntries($class);

    expect(collect($entries)->firstWhere('action', 'google_linked'))
        ->not->toBeNull()
        ->detail->toBe('student.google@example.com');
});

test('releasing grades is recorded with the assignment, section and count', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'answer']);
    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 9]);
    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]]);

    $entry = collect(auditEntries($class))->firstWhere('action', 'grades_released');

    expect($entry)->not->toBeNull()
        ->and($entry['detail'])->toContain($class->assignment->title)
        ->and($entry['actor'])->toBe($class->instructor->name);
});

test('changing TA permissions and removing a member are recorded', function () {
    $class = Classroom::make();
    $ta = $class->run(fn () => Enrollment::query()->where('user_id', $class->ta->id)->firstOrFail());
    $student = $class->run(fn () => Enrollment::query()->where('user_id', $class->student->id)->firstOrFail());

    $this->actingAs($class->instructor)
        ->patch($class->url("sections/{$class->section->id}/members/{$ta->id}"), ['permissions' => ['release_grades']])
        ->assertRedirect();
    $this->delete($class->url("sections/{$class->section->id}/members/{$student->id}"))->assertRedirect();

    $actions = collect(auditEntries($class))->pluck('action');

    expect($actions)->toContain('ta_permissions_changed')->toContain('member_removed');
});
