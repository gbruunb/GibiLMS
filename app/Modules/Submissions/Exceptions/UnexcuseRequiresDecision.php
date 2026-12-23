<?php

namespace App\Modules\Submissions\Exceptions;

use DomainException;

/**
 * Lifting an excuse on an unsubmitted, overdue submission needs the instructor
 * to pick a new due date or confirm it is missing (answer to backend-design section 20).
 */
final class UnexcuseRequiresDecision extends DomainException
{
    public function __construct()
    {
        parent::__construct('Choose a new due date for this student or confirm the work is missing.');
    }
}
