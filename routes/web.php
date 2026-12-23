<?php

use App\Http\Controllers\HomeController;
use App\Modules\Courses\Controllers\SearchController;
use App\Modules\Submissions\Controllers\MyWorkController;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->name('home');

Route::middleware(['auth', 'verified', 'has-membership'])->group(function () {
    Route::get('my-work', MyWorkController::class)->name('my-work');
    Route::get('search', SearchController::class)->name('search');
    // Kept for the starter kit's links; the real home is /my-work.
    Route::redirect('dashboard', '/my-work')->name('dashboard');
});

require __DIR__.'/settings.php';

if (app()->isLocal()) {
    Route::inertia('dev/design-system', 'dev/design-system')->name('dev.design-system');
}
