<?php

use App\Modules\Notifications\Controllers\NotificationController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::get('notifications/recent', [NotificationController::class, 'recent'])->name('notifications.recent');
    Route::get('notifications/{id}', [NotificationController::class, 'open'])->name('notifications.open');
    Route::post('notifications/read-all', [NotificationController::class, 'readAll'])->name('notifications.read-all');
    Route::get('settings/notifications', [NotificationController::class, 'preferences'])->name('notifications.preferences');
    Route::put('settings/notifications', [NotificationController::class, 'updatePreferences'])->name('notifications.preferences.update');
    Route::post('push-subscriptions', [NotificationController::class, 'subscribe'])->name('push.subscribe');
    Route::delete('push-subscriptions', [NotificationController::class, 'unsubscribe'])->name('push.unsubscribe');
});
