<?php

namespace App\Modules\Assignments\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Assignments\Actions\ManageModules;
use App\Modules\Courses\Models\Course;
use App\Modules\Courses\Models\CourseModule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

final class ModuleController extends Controller
{
    public function store(Request $request, Course $course, ManageModules $modules): RedirectResponse
    {
        $this->authorize('manage', $course);
        $modules->handle($course, $request->validate(['title' => ['required', 'string', 'max:255']])['title']);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Unit added.')]);

        return back();
    }

    public function update(Request $request, Course $course, CourseModule $module): RedirectResponse
    {
        $this->authorize('manage', $course);
        abort_unless($module->course_id === $course->id, 404);
        $module->update($request->validate(['title' => ['required', 'string', 'max:255']]));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Unit renamed.')]);

        return back();
    }

    public function reorder(Request $request, Course $course, ManageModules $modules): RedirectResponse
    {
        $this->authorize('manage', $course);
        $data = $request->validate([
            'modules' => ['array'],
            'modules.*' => ['integer'],
            'placements' => ['array'],
            'placements.*.module_id' => ['nullable', 'integer'],
            'placements.*.assignment_ids' => ['array'],
            'placements.*.assignment_ids.*' => ['integer'],
        ]);

        if (isset($data['modules'])) {
            $modules->reorder($course, $data['modules']);
        }

        foreach ($data['placements'] ?? [] as $placement) {
            $modules->placeAssignments($course, $placement['module_id'] ?? null, $placement['assignment_ids'] ?? []);
        }

        return back();
    }

    public function destroy(Course $course, CourseModule $module, ManageModules $modules): RedirectResponse
    {
        $this->authorize('manage', $course);
        abort_unless($module->course_id === $course->id, 404);
        $modules->delete($module);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Unit deleted. Its materials and work moved to Not in a unit.')]);

        return back();
    }
}
