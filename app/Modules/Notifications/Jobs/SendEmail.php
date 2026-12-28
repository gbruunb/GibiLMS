<?php

namespace App\Modules\Notifications\Jobs;

use App\Modules\Integrations\Contracts\EmailSender;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Integrations\Data\EmailSendFailed;
use App\Modules\Notifications\Models\EmailMessageLog;
use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\Middleware\RateLimited;
use Illuminate\Support\Facades\Log;

/**
 * Sends one email from the `mail` queue (MAIL-1). Retries with growing gaps on
 * 429, 5xx and timeouts for up to 24 hours or until the email expires (MAIL-4);
 * gives up at once on 401, 403, 404 and 422 and alerts the admin (MAIL-5).
 * Encrypted in the queue: the message holds password reset and invite links.
 */
final class SendEmail implements ShouldBeEncrypted, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public function __construct(public EmailMessage $message, public int $logId)
    {
        $this->onQueue('mail');
    }

    /**
     * @return list<object>
     */
    public function middleware(): array
    {
        return [new RateLimited('fastunb')];
    }

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [60, 300, 900, 1800, 3600];
    }

    public function retryUntil(): DateTimeInterface
    {
        $log = EmailMessageLog::query()->find($this->logId);
        $limit = CarbonImmutable::now()->addDay();

        return $log?->expires_at !== null && $log->expires_at->lessThan($limit) ? $log->expires_at : $limit;
    }

    public function handle(EmailSender $sender): void
    {
        $log = EmailMessageLog::query()->findOrFail($this->logId);

        if ($log->expires_at !== null && $log->expires_at->isPast()) {
            $log->update(['status' => 'expired']);

            return;
        }

        $log->increment('attempts');

        try {
            $messageId = $sender->send($this->message);
        } catch (EmailSendFailed $e) {
            $log->update(['last_error' => mb_substr($e->getMessage(), 0, 250)]);

            if (! $e->retryable) {
                $log->update(['status' => 'failed']);
                Log::critical('FastUNB rejected an email; check API key, account or template', [
                    'template' => $this->message->template,
                    'status' => $e->status,
                ]);
                $this->fail($e);

                return;
            }

            throw $e;
        }

        $log->update(['status' => 'sent', 'message_id' => $messageId, 'last_error' => null]);
    }
}
