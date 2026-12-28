<?php

namespace App\Console\Commands\Spikes;

use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/**
 * Phase 4 spike: answers the FastUNB questions the manual leaves open
 * (spec "การส่งอีเมลผ่าน FastUNB"). Not used by the app itself.
 *
 *   php artisan spike:fastunb you@example.com --template=tpl_xxx
 *   php artisan spike:fastunb you@example.com --template=tpl_xxx --retry
 *   php artisan spike:fastunb you@example.com --template=tpl_xxx --bulk=other@example.com
 */
final class FastUnbSpike extends Command
{
    protected $signature = 'spike:fastunb
        {email : Recipient for the test}
        {--template= : Template ID to send with}
        {--retry : Send the same request twice to see whether a retry duplicates the email}
        {--bulk= : Comma separated extra recipients to try /send/bulk}
        {--status= : Only look up the status of this message_id}';

    protected $description = 'Spike: try FastUNB features the manual does not document';

    public function handle(): int
    {
        if (! config('services.fastunb.key')) {
            $this->error('Set FASTUNB_API_KEY in .env first.');

            return self::FAILURE;
        }

        if ($messageId = $this->option('status')) {
            return $this->showStatus((string) $messageId);
        }

        $template = (string) $this->option('template');

        if ($template === '') {
            $this->error('Pass --template=<template id>.');

            return self::FAILURE;
        }

        $payload = [
            'template_id' => $template,
            'recipient' => ['email' => $this->argument('email'), 'first_name' => 'ทดสอบ', 'last_name' => 'GibiLMS'],
            'variables' => $this->variables(),
        ];

        if ($bulk = $this->option('bulk')) {
            return $this->sendBulk($payload, explode(',', (string) $bulk));
        }

        $first = $this->send('/send', $payload);

        if ($this->option('retry')) {
            $this->warn('Sending the identical request again (simulated retry after timeout).');
            $second = $this->send('/send', $payload);
            $this->line('Two message ids: '.json_encode([$first['message_id'] ?? null, $second['message_id'] ?? null]));
            $this->line('Check the inbox: two emails means retries need our own de-duplication.');
        }

        if (isset($first['message_id'])) {
            $this->line('Waiting 10 seconds, then checking status...');
            sleep(10);

            return $this->showStatus((string) $first['message_id']);
        }

        return self::SUCCESS;
    }

    /**
     * Every variable any GibiLMS template uses (docs/fastunb-templates.md), so
     * one command tries all eight templates. Values mimic what the app sends.
     *
     * @return array<string, string>
     */
    private function variables(): array
    {
        $url = rtrim((string) config('app.url'), '/');

        return [
            'verify_url' => $url.'/email/verify',
            'reset_url' => $url.'/reset-password/test',
            'invite_url' => $url.'/invitations/test',
            'course_name' => 'CS101 การเขียนโปรแกรมเบื้องต้น',
            'institution_name' => 'มหาวิทยาลัยทดสอบ',
            'assignment_title' => 'รายงานบทที่ 3',
            'due_at' => '25/12/2026 23:59',
            'assignment_url' => $url.'/my-work',
            'summary_date' => '23 ธันวาคม 2026',
            'todo_url' => $url.'/my-work',
            // Same shape as SendDailyDigests: one "- course: title" line per item.
            'items' => "- CS101 การเขียนโปรแกรมเบื้องต้น: รายงานบทที่ 3\n- MA102 แคลคูลัส 1: แบบฝึกหัด 5\n- EN201 การเขียนภาษาอังกฤษ: Essay",
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  list<string>  $extra
     */
    private function sendBulk(array $payload, array $extra): int
    {
        $recipients = array_map(
            fn (string $email) => ['email' => trim($email), 'first_name' => 'ทดสอบ'],
            [(string) $this->argument('email'), ...$extra],
        );

        $this->send('/send/bulk', [
            'template_id' => $payload['template_id'],
            'global_variables' => $payload['variables'],
            'recipients' => $recipients,
        ]);

        return self::SUCCESS;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function send(string $path, array $payload): array
    {
        try {
            $response = $this->client()->post($path, $payload);
        } catch (ConnectionException $e) {
            $this->error('Connection failed: '.$e->getMessage());

            return [];
        }

        $this->line("POST {$path} -> HTTP {$response->status()}");
        $this->line($response->body());

        /** @var array<string, mixed> */
        return $response->json() ?? [];
    }

    private function showStatus(string $messageId): int
    {
        $response = $this->client()->get("/logs/{$messageId}");
        $this->line("GET /logs/{$messageId} -> HTTP {$response->status()}");
        $this->line($response->body());

        return $response->successful() ? self::SUCCESS : self::FAILURE;
    }

    private function client(): PendingRequest
    {
        return Http::baseUrl((string) config('services.fastunb.url'))
            ->withHeaders(['X-API-Key' => (string) config('services.fastunb.key')])
            ->acceptJson()
            ->asJson()
            ->timeout((int) config('services.fastunb.timeout'));
    }
}
