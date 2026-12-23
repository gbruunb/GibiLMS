<?php

namespace App\Modules\Submissions\Exceptions;

use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use DomainException;

final class InvalidSubmissionTransition extends DomainException
{
    public function __construct(
        public readonly Transition $transition,
        public readonly SubmissionState $from,
        string $message = '',
    ) {
        parent::__construct($message !== '' ? $message : "Cannot {$transition->value} a submission that is {$from->value}.");
    }
}
