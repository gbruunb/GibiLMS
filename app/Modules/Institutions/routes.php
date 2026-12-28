<?php

use App\Modules\Institutions\Controllers\InstitutionAdminController;
use App\Modules\Institutions\Controllers\PlatformInstitutionController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}/admin')->group(function () {
    Route::get('members', [InstitutionAdminController::class, 'members'])->name('admin.members');
    Route::post('admins', [InstitutionAdminController::class, 'inviteAdmin'])->name('admin.invite');
    Route::delete('invitations/{invitation}', [InstitutionAdminController::class, 'revokeInvitation'])->name('admin.invitations.revoke');
    Route::get('audit', [InstitutionAdminController::class, 'audit'])->name('admin.audit');
});

Route::middleware(['auth', 'verified', 'platform-admin'])->prefix('platform')->group(function () {
    Route::get('institutions', [PlatformInstitutionController::class, 'index'])->name('platform.institutions');
    Route::post('institutions', [PlatformInstitutionController::class, 'store'])->name('platform.institutions.store');
    Route::post('storage/refresh', [PlatformInstitutionController::class, 'refreshUsage'])->name('platform.storage.refresh');
});
