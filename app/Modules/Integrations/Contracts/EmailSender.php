<?php

namespace App\Modules\Integrations\Contracts;

use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Integrations\Data\EmailSendFailed;

interface EmailSender
{
    /**
     * @return string The provider's message id.
     *
     * @throws EmailSendFailed
     */
    public function send(EmailMessage $message): string;

    /**
     * Provider-side delivery status, e.g. delivered or bounced (MAIL-6).
     */
    public function status(string $messageId): ?string;
}
