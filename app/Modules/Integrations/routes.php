<?php

use App\Modules\Integrations\Controllers\DriveController;
use App\Modules\Integrations\Controllers\LocalStorageController;
use App\Modules\Integrations\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::post('uploads', [UploadController::class, 'store'])->middleware('throttle:60,1')->name('uploads.store');
    Route::get('uploads/{file}', [UploadController::class, 'show'])->name('uploads.show');
    Route::post('uploads/{file}/complete', [UploadController::class, 'complete'])->name('uploads.complete');
    Route::get('files/{file}', [UploadController::class, 'download'])->name('files.download');
    Route::get('files/{file}/drive-status', [DriveController::class, 'status'])->name('files.drive-status');
    Route::post('drive/files', [DriveController::class, 'attach'])->middleware('throttle:60,1')->name('drive.attach');
    Route::post('drive/copies/{copy}', [DriveController::class, 'attachCopy'])->name('drive.copies.attach');
});

// Local stand-in for presigned storage URLs (FILE_STORAGE=local only).
// CSRF is skipped for these paths in bootstrap/app.php; the signature protects them.
Route::middleware('signed')->group(function () {
    Route::put('local-storage/parts/{upload}/{part}', [LocalStorageController::class, 'part'])->name('local-storage.part');
    Route::get('local-storage/files/{key}', [LocalStorageController::class, 'file'])->name('local-storage.file');
});
