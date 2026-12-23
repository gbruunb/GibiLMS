<?php

use App\Modules\Grading\Controllers\GradebookController;
use App\Modules\Grading\Controllers\GradingController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::get('publications/{assignmentSection}/grading', [GradingController::class, 'index'])->name('grading.index');
    Route::post('publications/{assignmentSection}/release', [GradingController::class, 'release'])->name('grading.release');
    Route::get('submissions/{submission}/grade', [GradingController::class, 'show'])->name('grading.show');
    Route::put('submissions/{submission}/grade', [GradingController::class, 'draft'])->name('grading.draft');
    Route::put('submissions/{submission}/rubric', [GradingController::class, 'rubric'])->name('grading.rubric');
    Route::post('submissions/{submission}/return', [GradingController::class, 'return'])->name('grading.return');
    Route::post('submissions/{submission}/excuse', [GradingController::class, 'excuse'])->name('grading.excuse');
    Route::post('submissions/{submission}/unexcuse', [GradingController::class, 'unexcuse'])->name('grading.unexcuse');
    Route::post('submissions/{submission}/comments', [GradingController::class, 'comment'])->name('submissions.comment');

    Route::get('courses/{course}/gradebook', [GradebookController::class, 'show'])->name('gradebook.show');
    Route::get('courses/{course}/gradebook/export', [GradebookController::class, 'export'])->name('gradebook.export');
    Route::put('courses/{course}/categories', [GradebookController::class, 'categories'])->name('gradebook.categories');
    Route::put('courses/{course}/scale', [GradebookController::class, 'scale'])->name('gradebook.scale');
    Route::put('assignments/{assignment}/rubric', [GradebookController::class, 'rubric'])->name('rubric.update');
    Route::get('sections/{section}/my-grades', [GradebookController::class, 'mine'])->name('grades.mine');
});
