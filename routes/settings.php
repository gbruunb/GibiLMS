<?php

use App\Http\Controllers\Settings\LocaleController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use App\Modules\Integrations\Controllers\DriveController;
use App\Modules\Integrations\Controllers\GoogleController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::delete('settings/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::post('settings/sessions/logout-others', [SecurityController::class, 'logoutOthers'])
        ->middleware('password.confirm')
        ->name('sessions.logout-others');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');
    Route::patch('settings/locale', LocaleController::class)->name('locale.update');

    Route::get('settings/google', [GoogleController::class, 'settings'])->name('google.settings');
    Route::get('settings/google/connect', [GoogleController::class, 'connect'])->name('google.connect');
    Route::get('settings/google/drive', [GoogleController::class, 'connectDrive'])->name('google.drive.connect');
    Route::get('google/drive/token', [DriveController::class, 'token'])->middleware('throttle:30,1')->name('google.drive.token');
    Route::delete('settings/google', [GoogleController::class, 'disconnect'])->name('google.disconnect');
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');

// Google sign-in (AUTH-1). Callback serves both sign-in and connecting from settings.
Route::get('auth/google/redirect', [GoogleController::class, 'redirect'])->middleware('guest')->name('google.redirect');
Route::get('auth/google/callback', [GoogleController::class, 'callback'])->name('google.callback');
