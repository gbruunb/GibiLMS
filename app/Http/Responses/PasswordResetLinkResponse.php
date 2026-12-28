<?php

namespace App\Http\Responses;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse;
use Laravel\Fortify\Contracts\SuccessfulPasswordResetLinkRequestResponse;

/**
 * Same toast whether or not the address has an account, so the form cannot be
 * used to find out who is registered. Only throttling says something else.
 */
final class PasswordResetLinkResponse implements FailedPasswordResetLinkRequestResponse, SuccessfulPasswordResetLinkRequestResponse
{
    public function __construct(protected string $status) {}

    /**
     * @param  Request  $request
     */
    public function toResponse($request): JsonResponse|RedirectResponse
    {
        $throttled = $this->status === Password::RESET_THROTTLED;
        $message = $throttled
            ? __('A reset link was sent a moment ago. Wait a minute before asking again.')
            : __('A password reset link was sent to your email.');

        if ($request->wantsJson()) {
            return new JsonResponse(['message' => $message], $throttled ? 429 : 200);
        }

        Inertia::flash('toast', ['type' => $throttled ? 'warning' : 'success', 'message' => $message]);

        return back();
    }
}
