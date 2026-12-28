<?php

namespace App\Support\Errors;

use App\Http\Middleware\HandleInertiaRequests;
use App\Modules\Submissions\Exceptions\InvalidSubmissionTransition;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Turns HTTP errors into the single Inertia error page (docs/backend-design.md section 9).
 */
final class RenderErrorPage
{
    /**
     * Sent by the browser when Back is pressed in a tab whose account changed
     * (resources/js/lib/account-sync.ts).
     */
    public const ACCOUNT_CHANGED_HEADER = 'X-Account-Changed';

    /** Statuses that get the shared error page. Others keep Laravel's response. */
    private const PAGE_STATUSES = [401, 403, 404, 429, 500, 503];

    /**
     * D3: a guest opening a protected page gets a 401 page with a sign-in
     * button, not a redirect. The page they wanted is kept as the intended URL.
     */
    public static function unauthenticated(AuthenticationException $e, Request $request): ?Response
    {
        if (self::wantsJson($request)) {
            return null;
        }

        if ($request->header(self::ACCOUNT_CHANGED_HEADER)) {
            return self::home();
        }

        if ($request->isMethod('GET')) {
            redirect()->setIntendedUrl($request->fullUrl());
        }

        return self::page(401, $request);
    }

    /**
     * The work moved on since this page was opened (another tab, a double
     * click): say so and show the page again with its present state.
     */
    public static function staleSubmission(InvalidSubmissionTransition $e, Request $request): Response
    {
        $message = (string) __('This work has changed since you opened the page, so nothing was done. Check its status now.');

        if (self::wantsJson($request)) {
            return new JsonResponse(['message' => $message], 409);
        }

        Inertia::flash('toast', ['type' => 'warning', 'message' => $message]);

        return back();
    }

    public static function respond(Response $response, Throwable $e, Request $request): Response
    {
        $status = $response->getStatusCode();

        if (self::wantsJson($request)) {
            return $response;
        }

        if ($status === 419) {
            Inertia::flash('toast', [
                'type' => 'warning',
                'message' => __('This page expired. Please try again.'),
            ]);

            return back();
        }

        // Keep Laravel's debug page for server errors while developing.
        if ($status >= 500 && config('app.debug')) {
            return $response;
        }

        if (! in_array($status, self::PAGE_STATUSES, true)) {
            return $response;
        }

        // A page of the previous account, reached with Back: go to this
        // account's own home instead of flashing an error page.
        if (in_array($status, [403, 404], true) && $request->header(self::ACCOUNT_CHANGED_HEADER)) {
            return self::home();
        }

        return self::page($status, $request, $response);
    }

    private static function home(): Response
    {
        Inertia::flash('toast', [
            'type' => 'warning',
            'message' => __('The account you use now cannot open that page, so you are on your home page.'),
        ]);

        return redirect()->route('home');
    }

    private static function page(int $status, Request $request, ?Response $original = null): Response
    {
        $signedIn = $request->user() !== null;

        // Unknown URLs fail before the web middleware runs, so the page would miss
        // the asset version (forcing a full reload on the next click) and shared props.
        $middleware = app(HandleInertiaRequests::class);
        Inertia::version(fn () => $middleware->version($request));
        Inertia::share($middleware->share($request));

        $response = Inertia::render('errors/show', [
            'status' => $status,
            // Computed here so the "home" button never flashes the login page (to-do N5).
            'homeUrl' => $signedIn ? route('my-work') : route('login'),
            'loginUrl' => $signedIn ? null : route('login'),
            'retryAfter' => $original?->headers->get('Retry-After'),
        ])->toResponse($request);

        return $response->setStatusCode($status);
    }

    private static function wantsJson(Request $request): bool
    {
        return $request->is('api/*') || $request->expectsJson();
    }
}
