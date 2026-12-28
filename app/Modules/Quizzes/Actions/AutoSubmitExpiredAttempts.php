<?php

namespace App\Modules\Quizzes\Actions;

use App\Modules\Quizzes\Models\QuizAttempt;
use App\Support\Tenancy\Tenancy;
use Throwable;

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

        $submitted = 0;

        foreach ($expired as $attempt) {
            // One attempt that fails must not hold back everyone after it.
            try {
                Tenancy::run($attempt->institution_id, fn () => $this->submit->handle($attempt, null));
                $submitted++;
            } catch (Throwable $e) {
                report($e);
            }
        }

        return $submitted;
    }
}
