<?php

namespace App\Modules\Submissions\Enums;

use App\Modules\Submissions\Enums\SubmissionState as S;

/**
 * Every allowed state change (docs/backend-design.md section 7).
 * `unexcuse` goes back to whatever state the submission had before.
 */
enum Transition: string
{
    case Submit = 'submit';
    case Withdraw = 'withdraw';
    case ReleaseGrade = 'release_grade';
    case ReturnForRevision = 'return_for_revision';
    case Resubmit = 'resubmit';
    case Reopen = 'reopen';
    case Excuse = 'excuse';
    case Unexcuse = 'unexcuse';

    /**
     * @return list<S>
     */
    public function sources(): array
    {
        return match ($this) {
            self::Submit => [S::NotSubmitted],
            self::Withdraw, self::ReleaseGrade, self::ReturnForRevision => [S::Submitted],
            self::Resubmit => [S::Returned],
            self::Reopen => [S::Graded],
            self::Excuse => [S::NotSubmitted, S::Submitted, S::Graded, S::Returned],
            self::Unexcuse => [S::Excused],
        };
    }

    /**
     * Target state; null for unexcuse, whose target is the remembered state.
     */
    public function to(): ?S
    {
        return match ($this) {
            self::Submit, self::Resubmit => S::Submitted,
            self::Withdraw => S::NotSubmitted,
            self::ReleaseGrade => S::Graded,
            self::ReturnForRevision, self::Reopen => S::Returned,
            self::Excuse => S::Excused,
            self::Unexcuse => null,
        };
    }

    public function allowsFrom(S $state): bool
    {
        return in_array($state, $this->sources(), true);
    }

    public function requiresReason(): bool
    {
        return in_array($this, [self::Excuse, self::Unexcuse], true);
    }
}
