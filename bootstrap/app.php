<?php

use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Modules\Submissions\Exceptions\InvalidSubmissionTransition;
use App\Support\Errors\RenderErrorPage;
use App\Support\Inertia\KeepPageAfterAction;
use App\Support\Localization\SetLocale;
use App\Support\Tenancy\ResolveInstitution;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\AuthenticateSession;
use Inertia\EncryptHistoryMiddleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->validateCsrfTokens(except: ['local-storage/*']);

        $middleware->alias([
            'institution' => ResolveInstitution::class,
            'platform-admin' => EnsurePlatformAdmin::class,
        ]);

        // Tenant models in the URL are bound only after the institution is known.
        $middleware->prependToPriorityList(
            before: SubstituteBindings::class,
            prepend: ResolveInstitution::class,
        );

        $middleware->web(append: [
            AuthenticateSession::class,
            SetLocale::class,
            HandleAppearance::class,
            HandleInertiaRequests::class,
            KeepPageAfterAction::class,
            // Page data in browser history is encrypted (to-do N5).
            EncryptHistoryMiddleware::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // A double click or an old tab, not a fault of the server.
        $exceptions->dontReport(InvalidSubmissionTransition::class);
        $exceptions->render(RenderErrorPage::staleSubmission(...));
        $exceptions->render(RenderErrorPage::unauthenticated(...));
        $exceptions->respond(RenderErrorPage::respond(...));
    })->create();
