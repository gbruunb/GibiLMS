<?php

namespace App\Modules\Integrations\Exceptions;

use RuntimeException;

final class DriveRequestFailed extends RuntimeException
{
    public function __construct(string $message, public readonly bool $retryable)
    {
        parent::__construct($message);
    }
}
