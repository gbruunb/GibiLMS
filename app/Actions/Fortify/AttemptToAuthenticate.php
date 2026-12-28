<?php

namespace App\Actions\Fortify;

use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Actions\AttemptToAuthenticate as FortifyAttemptToAuthenticate;

/**
 * A wrong email or password is reported under `credentials`, not `email`, so the
 * login page marks both fields instead of implying the email is the problem.
 */
final class AttemptToAuthenticate extends FortifyAttemptToAuthenticate
{
    /**
     * @param  Request  $request
     */
    protected function throwFailedAuthenticationException($request)
    {
        $this->limiter->increment($request);

        throw ValidationException::withMessages([
            'credentials' => [trans('auth.failed')],
        ]);
    }
}
