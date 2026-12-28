<?php

use App\Modules\Integrations\Controllers\LocalStorageController;
use App\Modules\Integrations\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::post('uploads/check', [UploadController::class, 'check'])->middleware('throttle:60,1')->name('uploads.check');
    Route::post('uploads', [UploadController::class, 'store'])->middleware('throttle:60,1')->name('uploads.store');
    Route::get('uploads/{file}', [UploadController::class, 'show'])->name('uploads.show');
    Route::post('uploads/{file}/complete', [UploadController::class, 'complete'])->name('uploads.complete');
    Route::get('files/{file}', [UploadController::class, 'download'])->name('files.download');
});

// Local stand-in for presigned storage URLs (FILE_STORAGE=local only).
// CSRF is skipped for these paths in bootstrap/app.php; the signature protects them.
Route::middleware('signed')->group(function () {
    Route::put('local-storage/parts/{upload}/{part}', [LocalStorageController::class, 'part'])->name('local-storage.part');
    Route::get('local-storage/files/{key}', [LocalStorageController::class, 'file'])->name('local-storage.file');
});
