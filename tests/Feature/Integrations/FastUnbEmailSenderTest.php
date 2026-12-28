<?php

use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Integrations\Data\EmailSendFailed;
use App\Modules\Integrations\Services\FastUnbEmailSender;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/*
 * The FastUNB client against a faked API (docs/fastunb-manual-for-tanent.md):
 * what is sent, and which answers are worth retrying (MAIL-4, MAIL-5).
 */

beforeEach(function () {
    config(['services.fastunb.url' => 'https://fastunb.test/api/v1', 'services.fastunb.key' => 'key-1', 'services.fastunb.templates.assignment_new' => 'tpl-9']);
});

function newAssignmentEmail(): EmailMessage
{
    return new EmailMessage('assignment_new', 'student@example.test', 'Somchai', null, ['assignment_title' => 'Lab 1']);
}

test('an email goes to the send endpoint with the key, template and variables', function () {
    Http::fake(['fastunb.test/*' => Http::response(['message_id' => 'm-42'])]);

    expect((new FastUnbEmailSender)->send(newAssignmentEmail()))->toBe('m-42');

    Http::assertSent(fn ($r) => $r->url() === 'https://fastunb.test/api/v1/send'
        && $r->hasHeader('X-API-Key', 'key-1')
        && $r['template_id'] === 'tpl-9'
        && $r['recipient'] === ['email' => 'student@example.test', 'first_name' => 'Somchai']
        && $r['variables'] === ['assignment_title' => 'Lab 1']);
});

test('busy, broken or unreachable is retried; a rejection is not', function (Closure $answer, bool $retryable) {
    Http::fake(['fastunb.test/*' => $answer]);

    try {
        (new FastUnbEmailSender)->send(newAssignmentEmail());
        $this->fail('expected the send to fail');
    } catch (EmailSendFailed $e) {
        expect($e->retryable)->toBe($retryable);
    }
})->with([
    '429' => [fn () => Http::response('slow down', 429), true],
    '502' => [fn () => Http::response('bad gateway', 502), true],
    'timeout' => [fn () => throw new ConnectionException('timed out'), true],
    '401' => [fn () => Http::response('bad key', 401), false],
    '422' => [fn () => Http::response(['errors' => []], 422), false],
]);

test('an email without a configured template is refused before any request', function () {
    Http::fake();
    config(['services.fastunb.templates.assignment_new' => null]);

    expect(fn () => (new FastUnbEmailSender)->send(newAssignmentEmail()))->toThrow(fn (EmailSendFailed $e) => expect($e->retryable)->toBeFalse());
    Http::assertNothingSent();
});

test('the delivery status is read from the log endpoint', function () {
    Http::fake([
        'fastunb.test/api/v1/logs/m-1' => Http::response(['status' => 'delivered']),
        'fastunb.test/api/v1/logs/*' => Http::response([], 404),
    ]);

    expect((new FastUnbEmailSender)->status('m-1'))->toBe('delivered')
        ->and((new FastUnbEmailSender)->status('missing'))->toBeNull();
});
