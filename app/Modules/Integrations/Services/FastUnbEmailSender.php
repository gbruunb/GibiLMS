<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Contracts\EmailSender;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Integrations\Data\EmailSendFailed;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/**
 * FastUNB API client (docs/fastunb-manual-for-tanent.md).
 */
final class FastUnbEmailSender implements EmailSender
{
    public function send(EmailMessage $message): string
    {
        $templateId = config("services.fastunb.templates.{$message->template}");

        if (! is_string($templateId) || $templateId === '') {
            throw new EmailSendFailed("No FastUNB template configured for [{$message->template}].", retryable: false);
        }

        try {
            $response = $this->client()->post('/send', [
                'template_id' => $templateId,
                'recipient' => array_filter([
                    'email' => $message->email,
                    'first_name' => $message->firstName,
                    'last_name' => $message->lastName,
                ]),
                'variables' => $message->variables,
            ]);
        } catch (ConnectionException $e) {
            throw new EmailSendFailed('FastUNB unreachable: '.$e->getMessage(), retryable: true);
        }

        if (! $response->successful()) {
            throw EmailSendFailed::fromStatus($response->status(), $response->body());
        }

        return (string) $response->json('message_id');
    }

    public function status(string $messageId): ?string
    {
        $response = $this->client()->get("/logs/{$messageId}");

        return $response->successful() ? (string) $response->json('status') : null;
    }

    private function client(): PendingRequest
    {
        return Http::baseUrl((string) config('services.fastunb.url'))
            ->withHeaders(['X-API-Key' => (string) config('services.fastunb.key')])
            ->acceptJson()
            ->asJson()
            ->timeout((int) config('services.fastunb.timeout', 10));
    }
}
