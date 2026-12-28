<?php

use App\Modules\Integrations\Contracts\EmailSender;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Integrations\Data\EmailSendFailed;
use App\Modules\Notifications\Jobs\SendEmail;
use App\Modules\Notifications\Models\EmailMessageLog;
use Illuminate\Contracts\Queue\Job;
use Illuminate\Support\Facades\Log;

/*
 * The email job's own rules (MAIL-4, MAIL-5), run with a sender that answers
 * the way FastUNB would.
 */

function emailLog(array $attributes = []): EmailMessageLog
{
    return EmailMessageLog::query()->create(['template' => 'password_reset', 'status' => 'queued', 'attempts' => 0, ...$attributes]);
}

function sender(Closure $send): EmailSender
{
    return new class($send) implements EmailSender
    {
        public function __construct(private Closure $send) {}

        public function send(EmailMessage $message): string
        {
            return ($this->send)($message);
        }

        public function status(string $messageId): ?string
        {
            return null;
        }
    };
}

function runJob(EmailMessageLog $log, EmailSender $sender): SendEmail
{
    $job = new SendEmail(new EmailMessage('password_reset', 'a@example.test'), $log->id);
    $job->setJob(Mockery::mock(Job::class)->shouldIgnoreMissing());
    $job->handle($sender);

    return $job;
}

test('a sent email keeps the provider id and clears the last error', function () {
    $log = emailLog(['last_error' => 'old']);
    runJob($log, sender(fn () => 'msg-1'));

    expect($log->fresh()->only('status', 'message_id', 'attempts', 'last_error'))->toBe(['status' => 'sent', 'message_id' => 'msg-1', 'attempts' => 1, 'last_error' => null]);
});

test('an email past its expiry is not sent', function () {
    $log = emailLog(['expires_at' => now()->subMinute()]);
    runJob($log, sender(fn () => throw new LogicException('must not send')));

    expect($log->fresh()->status)->toBe('expired');
});

test('a rejected email fails at once and alerts the admin (MAIL-5)', function () {
    Log::spy();
    $log = emailLog();
    runJob($log, sender(fn () => throw EmailSendFailed::fromStatus(401, 'bad key')));

    expect($log->fresh()->only('status', 'attempts'))->toBe(['status' => 'failed', 'attempts' => 1])
        ->and($log->fresh()->last_error)->toContain('401');
    Log::shouldHaveReceived('critical')->once();
});

test('a busy or broken provider is retried (MAIL-4)', function () {
    $log = emailLog();

    expect(fn () => runJob($log, sender(fn () => throw EmailSendFailed::fromStatus(503, 'down'))))->toThrow(EmailSendFailed::class);
    expect($log->fresh()->only('status', 'attempts'))->toBe(['status' => 'queued', 'attempts' => 1]);
});

test('retries stop after a day, or sooner when the email expires sooner', function () {
    $this->freezeTime();

    $plain = new SendEmail(new EmailMessage('grade_released', 'a@example.test'), emailLog()->id);
    expect($plain->retryUntil()->getTimestamp())->toBe(now()->addDay()->getTimestamp());

    $reset = new SendEmail(new EmailMessage('password_reset', 'a@example.test'), emailLog(['expires_at' => now()->addHour()])->id);
    expect($reset->retryUntil()->getTimestamp())->toBe(now()->addHour()->getTimestamp());
});
