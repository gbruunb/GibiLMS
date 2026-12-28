<?php

use App\Modules\Grading\Models\Grade;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Models\SubmissionVersion;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\Classroom;

function handIn(Classroom $class, string $text = 'answer')
{
    return test()->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => $text]);
}

function gradeAndRelease(Classroom $class, int $points): void
{
    test()->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => $points]);
    test()->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]]);
}

test('the draft score never reaches the student\'s grades page (GRD-2)', function () {
    $class = Classroom::make();
    handIn($class);
    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 15.75]);

    $response = $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}/my-grades"))->assertOk();
    $response->assertInertia(fn (Assert $page) => $page->has("row.items.{$class->assignment->id}")->missing("row.items.{$class->assignment->id}.draft"));
    expect($response->getContent())->not->toContain('15.75');
});

test('repeating an action from an old page gives a message, not an error page', function () {
    $class = Classroom::make();
    handIn($class);
    $url = $class->url("submissions/{$class->submission->id}/return");
    $data = ['due_at' => now()->addDays(2)->toIso8601String()];

    $this->actingAs($class->instructor)->from('/my-work')->post($url, $data)->assertRedirect();
    $this->from('/my-work')->post($url, $data)->assertRedirect('/my-work')->assertSessionHas('inertia.flash_data.toast', fn ($toast) => $toast['type'] === 'warning');
    $this->postJson($url, $data)->assertStatus(409);
});

test('work returned after closing can be handed in until its own due date', function () {
    $class = Classroom::make();
    handIn($class);
    $class->run(fn () => $class->assignmentSection->update(['due_at' => now()->subDay(), 'closes_at' => now()->subHour()]));
    $this->actingAs($class->instructor)->post($class->url("submissions/{$class->submission->id}/return"), ['due_at' => now()->addDays(2)->toIso8601String()]);

    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignmentSection->id}"))->assertOk();
    handIn($class, 'second try')->assertRedirect();
    expect($class->run(fn () => SubmissionVersion::query()->where('submission_id', $class->submission->id)->count()))->toBe(2);

    $this->travel(3)->days();
    handIn($class, 'too late')->assertForbidden();
});

test('the same score after a resubmission can still be released', function () {
    $class = Classroom::make();
    handIn($class);
    gradeAndRelease($class, 15);
    $state = fn () => $class->run(fn () => Submission::query()->findOrFail($class->submission->id)->state->value);
    expect($state())->toBe('graded');

    $this->post($class->url("submissions/{$class->submission->id}/return"), ['due_at' => now()->addDays(2)->toIso8601String()]);
    handIn($class, 'better');
    expect($state())->not->toBe('graded');
    gradeAndRelease($class, 15);

    expect($state())->toBe('graded')
        ->and($class->run(fn () => Grade::query()->where('submission_id', $class->submission->id)->value('released_points')))->toBe('15.00');
});

test('the gradebook file survives a slash in the course code and text that looks like a formula', function () {
    $class = Classroom::make();
    $class->run(fn () => $class->course->update(['code' => 'CS/101\\A']));
    $class->student->update(['first_name' => '=HYPERLINK("http://evil.test")']);

    $response = $this->actingAs($class->instructor)->get($class->url("courses/{$class->course->id}/gradebook/export"))->assertOk();

    expect($response->headers->get('content-disposition'))->toContain('gradebook-CS-101-A.csv')
        ->and($response->streamedContent())->toContain("'=HYPERLINK");
});
