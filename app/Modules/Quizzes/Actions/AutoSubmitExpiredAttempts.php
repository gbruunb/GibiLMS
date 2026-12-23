<?php

namespace App\Modules\Quizzes\Actions;

use App\Modules\Quizzes\Models\QuizAttempt;
use App\Support\Tenancy\Tenancy;

/**
 * Scheduler, every minute (QUIZ-5). Waits out the grace period so answers sent
 * just before the deadline are saved first.
 */
final class AutoSubmitExpiredAttempts
{
    public function __construct(private SubmitAttempt $submit) {}

    public function handle(): int
    {
        $expired = Tenancy::acrossInstitutions(fn () => QuizAttempt::query()
            ->whereNull('submitted_at')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now()->subSeconds(QuizAttempt::GRACE_SECONDS))
            ->get());

        foreach ($expired as $attempt) {
            Tenancy::run($attempt->institution_id, fn () => $this->submit->handle($attempt, null));
        }

        return $expired->count();
    }
}
