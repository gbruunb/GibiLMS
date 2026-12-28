<?php

use App\Modules\Assignments\Actions\PublishScheduledAssignments;
use App\Modules\Integrations\Actions\CleanUpUploads;
use App\Modules\Notifications\Actions\SendDailyDigests;
use App\Modules\Notifications\Actions\SendDueReminders;
use App\Modules\Quizzes\Actions\AutoSubmitExpiredAttempts;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
| Scheduled work (docs/backend-design.md section 15). The scheduler service
| runs `schedule:work`; exactly one instance.
*/
Schedule::call(fn () => app(PublishScheduledAssignments::class)->handle())
    ->everyMinute()->name('publish-scheduled-assignments')->withoutOverlapping();

Schedule::call(fn () => app(AutoSubmitExpiredAttempts::class)->handle())
    ->everyMinute()->name('auto-submit-expired-quizzes')->withoutOverlapping();

Schedule::call(fn () => app(SendDueReminders::class)->handle())
    ->everyFifteenMinutes()->name('due-reminders')->withoutOverlapping();

Schedule::call(fn () => app(SendDailyDigests::class)->handle())
    ->dailyAt('18:00')->timezone('Asia/Bangkok')->name('daily-digest')->withoutOverlapping();

Schedule::call(fn () => app(CleanUpUploads::class)->handle())
    ->hourly()->name('clean-up-uploads')->withoutOverlapping();

// Spec: alert the admin when the queue has waited more than 5 minutes.
Schedule::call(function () {
    $oldest = DB::table('jobs')->whereNull('reserved_at')->min('available_at');

    if ($oldest !== null && (int) $oldest < now()->subMinutes(5)->getTimestamp()) {
        Log::critical('Queue backlog: a job has waited more than 5 minutes. Check the worker service.');
    }
})->everyMinute()->name('queue-backlog-check');
