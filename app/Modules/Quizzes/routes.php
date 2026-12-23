<?php

use App\Modules\Quizzes\Controllers\QuizBuilderController;
use App\Modules\Quizzes\Controllers\QuizGradingController;
use App\Modules\Quizzes\Controllers\QuizTakeController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::get('courses/{course}/quizzes/create', [QuizBuilderController::class, 'create'])->name('quizzes.create');
    Route::post('courses/{course}/quizzes', [QuizBuilderController::class, 'store'])->name('quizzes.store');
    Route::get('quizzes/{assignment}/edit', [QuizBuilderController::class, 'edit'])->name('quizzes.edit');
    Route::put('quizzes/{assignment}', [QuizBuilderController::class, 'update'])->name('quizzes.update');
    Route::post('quizzes/{assignment}/questions', [QuizBuilderController::class, 'storeQuestion'])->name('quizzes.questions.store');
    Route::put('quizzes/{assignment}/questions/{question}', [QuizBuilderController::class, 'updateQuestion'])->name('quizzes.questions.update');
    Route::delete('quizzes/{assignment}/questions/{question}', [QuizBuilderController::class, 'destroyQuestion'])->name('quizzes.questions.destroy');
    Route::post('quizzes/{assignment}/reveal', [QuizBuilderController::class, 'reveal'])->name('quizzes.reveal');
    Route::post('quizzes/{assignment}/regrade', [QuizBuilderController::class, 'regrade'])->name('quizzes.regrade');

    Route::get('publications/{assignmentSection}/quiz', [QuizTakeController::class, 'overview'])->name('quizzes.overview');
    Route::post('publications/{assignmentSection}/quiz/start', [QuizTakeController::class, 'start'])->middleware('throttle:20,1')->name('quizzes.start');
    Route::get('quiz-attempts/{attempt}', [QuizTakeController::class, 'show'])->name('quiz-attempts.show');
    // Autosave: generous limit, one call per answer change (QUIZ-4).
    Route::post('quiz-attempts/{attempt}/answers', [QuizTakeController::class, 'answer'])->middleware('throttle:240,1')->name('quiz-attempts.answer');
    Route::post('quiz-attempts/{attempt}/submit', [QuizTakeController::class, 'submit'])->name('quiz-attempts.submit');
    Route::get('quiz-attempts/{attempt}/review', [QuizTakeController::class, 'review'])->name('quiz-attempts.review');

    Route::get('quiz-attempts/{attempt}/grade', [QuizGradingController::class, 'show'])->name('quiz-attempts.grade');
    Route::put('quiz-answers/{answer}', [QuizGradingController::class, 'score'])->name('quiz-answers.score');
    Route::put('publications/{assignmentSection}/overrides/{user}', [QuizGradingController::class, 'override'])->name('quizzes.override');
});
