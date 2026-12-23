<?php

use App\Modules\Assignments\Controllers\AssignmentController;
use App\Modules\Assignments\Controllers\ModuleController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::get('courses/{course}/assignments/create', [AssignmentController::class, 'create'])->name('assignments.create');
    Route::post('courses/{course}/assignments', [AssignmentController::class, 'store'])->name('assignments.store');
    Route::get('assignments/{assignment}/edit', [AssignmentController::class, 'edit'])->name('assignments.edit');
    Route::put('assignments/{assignment}', [AssignmentController::class, 'update'])->name('assignments.update');
    Route::post('publications/{assignmentSection}/draft', [AssignmentController::class, 'revert'])->name('assignments.revert');

    Route::post('courses/{course}/modules', [ModuleController::class, 'store'])->name('modules.store');
    Route::patch('courses/{course}/modules/{module}', [ModuleController::class, 'update'])->name('modules.update');
    Route::put('courses/{course}/order', [ModuleController::class, 'reorder'])->name('modules.reorder');
    Route::delete('courses/{course}/modules/{module}', [ModuleController::class, 'destroy'])->name('modules.destroy');
});
