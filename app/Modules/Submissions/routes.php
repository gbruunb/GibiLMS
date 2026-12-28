<?php

use App\Modules\Submissions\Controllers\AssignmentWorkController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::get('assignments/{assignmentSection}', [AssignmentWorkController::class, 'show'])->name('assignments.show');
    Route::post('assignments/{assignmentSection}/submit', [AssignmentWorkController::class, 'submit'])->middleware('throttle:30,1')->name('assignments.submit');
    Route::post('assignments/{assignmentSection}/private-comments', [AssignmentWorkController::class, 'comment'])->middleware('throttle:30,1')->name('assignments.private-comment');
    Route::post('assignments/{assignmentSection}/withdraw', [AssignmentWorkController::class, 'withdraw'])->name('assignments.withdraw');
    Route::get('receipts/{version}', [AssignmentWorkController::class, 'receipt'])->name('submissions.receipt');
});
