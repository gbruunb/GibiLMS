<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Contracts\EmailSender;
use App\Modules\Integrations\Data\EmailMessage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Used when FASTUNB_API_KEY is empty (local and tests): writes the email to
 * the log and keeps it in memory so tests can assert on it.
 */
final class LogEmailSender implements EmailSender
{
    /** @var list<EmailMessage> */
    public array $sent = [];

    public function send(EmailMessage $message): string
    {
        $this->sent[] = $message;
        Log::info('Email (not sent, FastUNB not configured)', [
            'template' => $message->template,
            'to' => $message->email,
            'variables' => $message->variables,
        ]);

        return 'log_'.Str::lower(Str::random(12));
    }

    public function status(string $messageId): string
    {
        return 'delivered';
    }
}
