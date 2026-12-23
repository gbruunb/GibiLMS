<?php

namespace App\Modules\Assignments\Actions;

use App\Models\User;
use App\Modules\Assignments\Enums\AssignmentType;
use App\Modules\Assignments\Models\Assignment;
use App\Modules\Courses\Models\Course;

/**
 * Creates or updates the shared content of an assignment. Due dates live per
 * section and are set with PublishToSections (CNT-2).
 */
final class SaveAssignment
{
    /**
     * @param  array<string, mixed>  $data  title, instructions, max_points, module_id, category_id, type
     */
    public function handle(Course $course, array $data, User $actor, ?Assignment $assignment = null): Assignment
    {
        $assignment ??= new Assignment([
            'course_id' => $course->id,
            'author_id' => $actor->id,
            'type' => AssignmentType::tryFrom(is_string($data['type'] ?? null) ? $data['type'] : 'assignment') ?? AssignmentType::Assignment,
            'position' => (int) $course->assignments()->max('position') + 1,
        ]);

        $assignment->fill([
            'title' => $data['title'],
            'instructions' => $data['instructions'] ?? null,
            'max_points' => $data['max_points'] ?? null,
            'module_id' => $data['module_id'] ?? null,
            'category_id' => $data['category_id'] ?? null,
        ])->save();

        return $assignment;
    }

    /**
     * CNT-3: which sections an edit reaches, shown before the instructor confirms.
     *
     * @return array<int, array{section: string, status: string, submitted: int}>
     */
    public function affectedSections(Assignment $assignment): array
    {
        return $assignment->assignmentSections()->with('section')->withCount([
            'submissions as submitted' => fn ($q) => $q->whereNotNull('current_version_id'),
        ])->get()->map(fn ($as) => [
            'section' => $as->section->name,
            'status' => $as->status->value,
            'submitted' => (int) $as->getAttribute('submitted'),
        ])->values()->all();
    }
}
