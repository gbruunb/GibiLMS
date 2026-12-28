<?php

namespace App\Modules\Assignments\Actions;

use App\Modules\Assignments\Models\Assignment;
use App\Modules\Assignments\Models\Material;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use Illuminate\Support\Facades\DB;

/**
 * Units or weeks of a course and the order of their work (CNT-1).
 */
final class ManageModules
{
    public function handle(Course $course, string $title): CourseModule
    {
        return CourseModule::query()->create([
            'course_id' => $course->id,
            'title' => $title,
            'position' => (int) $course->modules()->max('position') + 1,
        ]);
    }

    /**
     * @param  list<int>  $moduleIds  In the new order.
     */
    public function reorder(Course $course, array $moduleIds): void
    {
        DB::transaction(function () use ($course, $moduleIds) {
            foreach ($moduleIds as $position => $id) {
                CourseModule::query()->where('course_id', $course->id)->whereKey($id)->update(['position' => $position]);
            }
        });
    }

    /**
     * @param  list<int>  $assignmentIds  In the new order within the module.
     */
    public function placeAssignments(Course $course, ?int $moduleId, array $assignmentIds): void
    {
        DB::transaction(function () use ($course, $moduleId, $assignmentIds) {
            foreach ($assignmentIds as $position => $id) {
                Assignment::query()->where('course_id', $course->id)->whereKey($id)->update(['module_id' => $moduleId, 'position' => $position]);
            }
        });
    }

    /** Work in the module moves to "no unit" first (composite FKs use NO ACTION). */
    public function delete(CourseModule $module): void
    {
        DB::transaction(function () use ($module) {
            Assignment::query()->where('module_id', $module->id)->update(['module_id' => null]);
            Material::query()->where('module_id', $module->id)->update(['module_id' => null]);
            $module->delete();
        });
    }
}
