<?php

use App\Modules\Assignments\Controllers\AssignmentController;
use App\Modules\Assignments\Controllers\MaterialController;
use App\Modules\Assignments\Controllers\ModuleController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::get('courses/{course}/assignments/create', [AssignmentController::class, 'create'])->name('assignments.create');
    Route::post('courses/{course}/assignments', [AssignmentController::class, 'store'])->name('assignments.store');
    Route::get('assignments/{assignment}/edit', [AssignmentController::class, 'edit'])->name('assignments.edit');
    Route::put('assignments/{assignment}', [AssignmentController::class, 'update'])->name('assignments.update');
    Route::post('publications/{assignmentSection}/draft', [AssignmentController::class, 'revert'])->name('assignments.revert');

    Route::get('courses/{course}/materials/create', [MaterialController::class, 'create'])->name('materials.create');
    Route::post('courses/{course}/materials', [MaterialController::class, 'store'])->name('materials.store');
    Route::get('materials/{material}', [MaterialController::class, 'show'])->name('materials.show');
    Route::get('materials/{material}/edit', [MaterialController::class, 'edit'])->name('materials.edit');
    Route::put('materials/{material}', [MaterialController::class, 'update'])->name('materials.update');
    Route::post('materials/{material}/publish', [MaterialController::class, 'publish'])->name('materials.publish');
    Route::post('materials/{material}/unpublish', [MaterialController::class, 'unpublish'])->name('materials.unpublish');
    Route::post('materials/{material}/move', [MaterialController::class, 'move'])->name('materials.move');
    Route::delete('materials/{material}', [MaterialController::class, 'destroy'])->name('materials.destroy');

    Route::post('courses/{course}/modules', [ModuleController::class, 'store'])->name('modules.store');
    Route::patch('courses/{course}/modules/{module}', [ModuleController::class, 'update'])->name('modules.update');
    Route::put('courses/{course}/order', [ModuleController::class, 'reorder'])->name('modules.reorder');
    Route::delete('courses/{course}/modules/{module}', [ModuleController::class, 'destroy'])->name('modules.destroy');
});
