<?php

namespace App\Modules\Integrations\Data;

use RuntimeException;

/**
 * retryable: 429, 5xx and timeouts (MAIL-4). Not retryable: 401, 403, 404, 422 (MAIL-5).
 */
final class EmailSendFailed extends RuntimeException
{
    public function __construct(string $message, public readonly bool $retryable, public readonly ?int $status = null)
    {
        parent::__construct($message);
    }

    public static function fromStatus(int $status, string $body): self
    {
        return new self("FastUNB responded {$status}: ".mb_substr($body, 0, 200), $status === 429 || $status >= 500, $status);
    }
}
