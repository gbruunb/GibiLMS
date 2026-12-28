<?php

namespace App\Http\Responses;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\PasswordResetResponse as PasswordResetResponseContract;

/**
 * After a reset the person is signed in straight away (they just proved they own
 * the inbox), unless two-factor is on: then they still pass the second factor.
 */
final class PasswordResetResponse implements PasswordResetResponseContract
{
    public function __construct(protected string $status) {}

    /**
     * @param  Request  $request
     */
    public function toResponse($request): JsonResponse|RedirectResponse
    {
        if ($request->wantsJson()) {
            return new JsonResponse(['message' => trans($this->status)], 200);
        }

        $user = User::query()->where('email', $request->string('email')->toString())->first();

        if ($user === null || $user->two_factor_confirmed_at !== null) {
            Inertia::flash('toast', ['type' => 'success', 'message' => __('Password changed. Sign in with your new password.')]);

            return redirect()->route('login');
        }

        Auth::login($user);
        $request->session()->regenerate();
        Inertia::flash('toast', ['type' => 'success', 'message' => __('Password changed. You are signed in.')]);

        return redirect()->route('home');
    }
}
