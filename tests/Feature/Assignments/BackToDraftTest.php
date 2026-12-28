<?php

use App\Modules\Assignments\Actions\PublishToSections;
use App\Modules\Assignments\Enums\PublishStatus;
use App\Modules\Submissions\Actions\SubmitAssignment;
use Illuminate\Validation\ValidationException;
use Tests\Support\Classroom;

test('the edit form cannot turn work students have submitted back into a draft', function () {
    $class = Classroom::make();
    $class->run(function () use ($class) {
        $class->assignmentSection->update(['status' => PublishStatus::Published]);
        app(SubmitAssignment::class)->handle($class->assignmentSection, $class->student, 'done');

        expect(fn () => app(PublishToSections::class)->handle($class->assignment, [
            ['section_id' => $class->section->id, 'draft' => true],
        ]))->toThrow(ValidationException::class);

        expect($class->assignmentSection->fresh()->status)->toBe(PublishStatus::Published);
    });
});

test('the edit page tells which sections already have submissions', function () {
    $class = Classroom::make();
    $class->run(function () use ($class) {
        $class->assignmentSection->update(['status' => PublishStatus::Published]);
        app(SubmitAssignment::class)->handle($class->assignmentSection, $class->student, 'done');
    });

    $this->actingAs($class->instructor)
        ->get($class->url("assignments/{$class->assignment->id}/edit"))
        ->assertInertia(fn ($page) => $page->where('sections.0.publication.hasSubmissions', true));
});
