<?php

use App\Modules\Courses\Enums\TaPermission;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Grading\Actions\SaveRubric;
use App\Modules\Grading\Models\Grade;
use App\Modules\Submissions\Enums\SubmissionState;
use Tests\Support\Classroom;

function submitted(Classroom $class): void
{
    test()->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'answer']);
}

test('draft grades stay hidden until released (GRD-2)', function () {
    $class = Classroom::make();
    submitted($class);

    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 15])->assertRedirect();

    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignmentSection->id}"))
        ->assertInertia(fn ($page) => $page->where('submission.grade', null));
});

test('points above the maximum are refused', function () {
    $class = Classroom::make();
    submitted($class);

    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 25])->assertSessionHasErrors('points');
});

test('rubric scores add up to the draft grade', function () {
    $class = Classroom::make();
    submitted($class);
    $rubric = $class->run(fn () => app(SaveRubric::class)->handle($class->assignment, [
        ['title' => 'Content', 'points' => 12],
        ['title' => 'Sources', 'points' => 8],
    ]));
    [$content, $sources] = $class->run(fn () => $rubric->criteria()->get()->all());

    $this->actingAs($class->ta)->put($class->url("submissions/{$class->submission->id}/rubric"), ['scores' => [
        $content->id => ['points' => 10, 'comment' => 'Good'],
        $sources->id => ['points' => 6.5],
    ]])->assertRedirect();

    expect($class->run(fn () => Grade::query()->where('submission_id', $class->submission->id)->value('draft_points')))->toBe('16.50');
});

test('release shows a preview, then releases exactly those grades (GRD-4)', function () {
    $class = Classroom::make();
    submitted($class);
    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 18]);

    $this->get($class->url("publications/{$class->assignmentSection->id}/grading"))
        ->assertInertia(fn ($page) => $page->component('grading/index')->where('releasePreview.release', [$class->submission->id]));

    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]])->assertRedirect();

    $class->run(function () use ($class) {
        expect($class->submission->fresh()->state)->toBe(SubmissionState::Graded)
            ->and($class->submission->fresh()->grade->released_points)->toBe('18.00');
    });

    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignmentSection->id}"))
        ->assertInertia(fn ($page) => $page->where('submission.grade.points', '18.00'));
});

test('a TA releases grades only when the instructor allows it', function () {
    $class = Classroom::make();
    submitted($class);
    $this->actingAs($class->ta)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 12]);

    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]])->assertForbidden();

    $class->run(fn () => Enrollment::query()->where('user_id', $class->ta->id)->update(['permissions' => json_encode([TaPermission::ReleaseGrades->value])]));
    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]])->assertRedirect();
});

test('lifting an excuse after the due date needs a decision', function () {
    $class = Classroom::make();
    $this->actingAs($class->instructor)->post($class->url("submissions/{$class->submission->id}/excuse"), ['reason' => 'Sick'])->assertRedirect();
    $this->travel(8)->days();

    $this->post($class->url("submissions/{$class->submission->id}/unexcuse"), ['reason' => 'Back'])->assertSessionHasErrors('decision');
    $this->post($class->url("submissions/{$class->submission->id}/unexcuse"), ['reason' => 'Back', 'due_at' => now()->addDays(3)->toIso8601String()])->assertRedirect();

    $class->run(function () use ($class) {
        expect($class->submission->fresh()->state)->toBe(SubmissionState::NotSubmitted)
            ->and($class->submission->fresh()->due_override_at)->not->toBeNull();
    });
});

test('students cannot grade or see the grading list', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->get($class->url("publications/{$class->assignmentSection->id}/grading"))->assertForbidden();
    $this->actingAs($class->student)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 20])->assertForbidden();
});

test('the gradebook exports CSV with totals (GRD-6)', function () {
    $class = Classroom::make();
    submitted($class);
    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 15]);
    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]]);

    $csv = $this->get($class->url("courses/{$class->course->id}/gradebook/export"))->assertOk()->streamedContent();

    expect($csv)->toContain($class->student->email)->toContain('75.00');
});

test('category weights must add up to 100', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)->put($class->url("courses/{$class->course->id}/categories"), ['categories' => [
        ['name' => 'Homework', 'weight' => 30, 'drop_lowest' => 0],
        ['name' => 'Exams', 'weight' => 60, 'drop_lowest' => 0],
    ]])->assertSessionHasErrors('categories');
});

test('my grades shows released points and the total', function () {
    $class = Classroom::make();
    submitted($class);
    $this->actingAs($class->instructor)->put($class->url("submissions/{$class->submission->id}/grade"), ['points' => 10]);
    $this->post($class->url("publications/{$class->assignmentSection->id}/release"), ['submission_ids' => [$class->submission->id]]);

    $this->actingAs($class->student)->get($class->url("sections/{$class->section->id}/my-grades"))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('grading/my-grades')->where('row.percent', '50.00'));
});
