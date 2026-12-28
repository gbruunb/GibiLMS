<?php

namespace App\Providers;

use App\Models\User;
use App\Modules\Assignments\Events\AssignmentPublished;
use App\Modules\Assignments\Events\MaterialPublished;
use App\Modules\Courses\Actions\NotifyInvitations;
use App\Modules\Courses\Events\AnnouncementPosted;
use App\Modules\Courses\Support\SectionRoles;
use App\Modules\Grading\Events\GradesReleased;
use App\Modules\Integrations\Contracts\EmailSender;
use App\Modules\Integrations\Contracts\FileStorage;
use App\Modules\Integrations\Services\FastUnbEmailSender;
use App\Modules\Integrations\Services\LocalFileStorage;
use App\Modules\Integrations\Services\LogEmailSender;
use App\Modules\Integrations\Services\R2FileStorage;
use App\Modules\Notifications\Listeners\SendLmsNotifications;
use App\Modules\Submissions\Events\SubmissionStateChanged;
use App\Support\Auth\LogoutOtherDevices;
use App\Support\Tenancy\CurrentInstitution;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Verified;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Http\Events\RequestHandled;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Lang;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Laravel\Passkeys\Events\PasskeyDeleted;

/**
 * Wires the modules under app/Modules: routes, policies and shared services.
 */
class ModulesServiceProvider extends ServiceProvider
{
    public const MODULES = [
        'Institutions',
        'Courses',
        'Assignments',
        'Submissions',
        'Quizzes',
        'Grading',
        'Notifications',
        'Integrations',
    ];

    public function register(): void
    {
        // Fresh for every request and every queued job.
        $this->app->scoped(CurrentInstitution::class);
        $this->app->scoped(SectionRoles::class);

        // Without an API key (local, tests) emails go to the log instead of FastUNB.
        $this->app->singleton(EmailSender::class, fn () => config('services.fastunb.key')
            ? new FastUnbEmailSender
            : new LogEmailSender);

        $this->app->singleton(FileStorage::class, fn () => config('services.file_storage') === 'r2'
            ? R2FileStorage::fromConfig()
            : new LocalFileStorage);
    }

    public function boot(): void
    {
        // GibiLMS strings live beside the Laravel-Lang ones (lang/app/{locale}.json).
        Lang::addJsonPath(lang_path('app'));

        // Scoped services (current institution, role cache) must not leak from one
        // request to the next in long-lived processes: FrankenPHP worker mode and tests.
        Event::listen(RequestHandled::class, fn () => $this->app->forgetScopedInstances());

        // Removing a passkey ends every other session (backend-design section 10).
        Event::listen(PasskeyDeleted::class, function (PasskeyDeleted $event): void {
            if ($event->user instanceof User) {
                app(LogoutOtherDevices::class)->handle($event->user, request()->hasSession() ? request()->session()->getId() : null);
            }
        });

        // Invitations sent before someone had an account reach their bell
        // once they verify their email or sign in.
        Event::listen([Verified::class, Login::class], function (Verified|Login $event): void {
            if ($event->user instanceof User) {
                app(NotifyInvitations::class)->handle($event->user);
            }
        });

        // Domain events to notifications (backend-design section 8).
        Event::listen(AssignmentPublished::class, [SendLmsNotifications::class, 'published']);
        Event::listen(SubmissionStateChanged::class, [SendLmsNotifications::class, 'stateChanged']);
        Event::listen(GradesReleased::class, [SendLmsNotifications::class, 'released']);
        Event::listen(AnnouncementPosted::class, [SendLmsNotifications::class, 'announced']);
        Event::listen(MaterialPublished::class, [SendLmsNotifications::class, 'materialPublished']);

        // MAIL-3: FastUNB allows 300 requests per minute.
        RateLimiter::for('fastunb', fn () => Limit::perMinute(300));

        // App\Modules\X\Models\Course => App\Modules\X\Policies\CoursePolicy
        Gate::guessPolicyNamesUsing(function (string $model): array {
            if (str_starts_with($model, 'App\\Modules\\')) {
                return [str_replace('\\Models\\', '\\Policies\\', $model).'Policy'];
            }

            return ['App\\Policies\\'.class_basename($model).'Policy'];
        });

        foreach (self::MODULES as $module) {
            $routes = app_path("Modules/{$module}/routes.php");

            if (is_file($routes)) {
                Route::middleware('web')->group($routes);
            }
        }
    }
}
