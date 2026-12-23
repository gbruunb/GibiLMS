<?php

namespace App\Modules\Quizzes\Data;

/**
 * What every grader returns (Liskov): points for objective questions, or
 * needs_review for essays. Never an error (spec SOLID table).
 */
final readonly class GradeResult
{
    private function __construct(public bool $needsReview, public ?string $points) {}

    public static function points(string $points): self
    {
        return new self(false, $points);
    }

    public static function needsReview(): self
    {
        return new self(true, null);
    }
}
