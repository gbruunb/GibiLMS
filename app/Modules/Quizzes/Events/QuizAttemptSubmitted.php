<?php

namespace App\Modules\Quizzes\Events;

use App\Modules\Quizzes\Models\QuizAttempt;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

final class QuizAttemptSubmitted implements ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(public readonly QuizAttempt $attempt) {}
}
