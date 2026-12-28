<?php

use App\Modules\Courses\Controllers\CourseController;
use App\Modules\Courses\Controllers\InvitationController;
use App\Modules\Courses\Controllers\JoinController;
use App\Modules\Courses\Controllers\SectionController;
use App\Modules\Courses\Controllers\SectionMemberController;
use App\Modules\Courses\Controllers\StreamController;
use Illuminate\Support\Facades\Route;

// Joining needs a verified email (answer to backend-design section 20).
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('join', [JoinController::class, 'show'])->name('join.show');
    Route::post('join', [JoinController::class, 'store'])->middleware('throttle:10,1')->name('join.store');
    Route::get('join/{code}', [JoinController::class, 'link'])->name('join.link');
    Route::get('invite/{token}', [InvitationController::class, 'show'])->name('invite.show');
    Route::post('invite/{token}', [InvitationController::class, 'accept'])->name('invite.accept');
    Route::get('invitations/{invitation}', [InvitationController::class, 'showMine'])->whereNumber('invitation')->name('invitations.show');
    Route::post('invitations/{invitation}', [InvitationController::class, 'acceptMine'])->whereNumber('invitation')->name('invitations.accept');
});

Route::middleware(['auth', 'verified', 'institution'])->prefix('u/{institution}')->group(function () {
    Route::get('courses', [CourseController::class, 'index'])->name('courses.index');
    Route::post('courses', [CourseController::class, 'store'])->name('courses.store');
    Route::get('courses/{course}', [CourseController::class, 'show'])->name('courses.show');
    Route::patch('courses/{course}/settings', [CourseController::class, 'updateSettings'])->name('courses.settings');
    Route::post('courses/{course}/archive', [CourseController::class, 'archive'])->name('courses.archive');
    Route::post('courses/{course}/unarchive', [CourseController::class, 'unarchive'])->name('courses.unarchive');
    Route::delete('courses/{course}', [CourseController::class, 'destroy'])->name('courses.destroy');
    Route::post('courses/{course}/sections', [SectionController::class, 'store'])->name('sections.store');

    Route::get('sections/{section}', [SectionController::class, 'show'])->name('sections.show');
    Route::post('sections/{section}/announcements', [StreamController::class, 'store'])->middleware('throttle:30,1')->name('announcements.store');
    Route::patch('announcements/{announcement}', [StreamController::class, 'pin'])->name('announcements.pin');
    Route::delete('announcements/{announcement}', [StreamController::class, 'destroy'])->name('announcements.destroy');
    Route::get('announcements/{announcement}/thread', [StreamController::class, 'thread'])->name('announcements.thread');
    Route::post('announcements/{announcement}/replies', [StreamController::class, 'reply'])->middleware('throttle:30,1')->name('announcements.reply');
    Route::delete('replies/{comment}', [StreamController::class, 'destroyReply'])->name('announcements.reply.destroy');
    Route::post('sections/{section}/stream/read', [StreamController::class, 'markRead'])->name('stream.read');
    Route::delete('class-comments/{comment}', [StreamController::class, 'destroyComment'])->name('assignments.comment.destroy');
    Route::post('assignments/{assignmentSection}/comments', [StreamController::class, 'comment'])->middleware('throttle:30,1')->name('assignments.comment');
    Route::patch('sections/{section}/notifications', [SectionController::class, 'mute'])->name('sections.mute');
    Route::get('sections/{section}/members', [SectionMemberController::class, 'index'])->name('sections.members');
    Route::post('sections/{section}/invitations', [SectionMemberController::class, 'invite'])->name('sections.invite');
    Route::delete('sections/{section}/invitations/{invitation}', [SectionMemberController::class, 'revoke'])->name('sections.invitations.revoke');
    Route::post('sections/{section}/import', [SectionMemberController::class, 'import'])->name('sections.import');
    Route::post('sections/{section}/join-code', [SectionMemberController::class, 'regenerate'])->name('sections.join-code.regenerate');
    Route::patch('sections/{section}/join-code', [SectionMemberController::class, 'toggle'])->name('sections.join-code.toggle');
    Route::patch('sections/{section}/members/{enrollment}', [SectionMemberController::class, 'update'])->name('sections.members.update');
    Route::delete('sections/{section}/members/{enrollment}', [SectionMemberController::class, 'destroy'])->name('sections.members.destroy');
});
