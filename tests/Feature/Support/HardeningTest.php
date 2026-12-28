<?php

use App\Models\User;
use App\Modules\Integrations\Actions\CleanUpUploads;
use App\Modules\Integrations\Actions\StartUpload;
use App\Modules\Integrations\Data\EmailMessage;
use App\Modules\Integrations\Models\File;
use App\Modules\Notifications\Actions\SendDueReminders;
use App\Modules\Notifications\Enums\NotificationChannel;
use App\Modules\Notifications\Enums\NotificationMode;
use App\Modules\Notifications\Jobs\SendEmail;
use App\Modules\Notifications\Support\NotificationPreferences;
use App\Support\Markdown;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\InvalidStateException;
use Tests\Support\Classroom;

test('https and the visitor\'s address come from the proxy, but only from a private one', function () {
    Route::get('/_proxy', fn () => ['secure' => request()->isSecure(), 'ip' => request()->ip()]);
    $headers = ['HTTP_X_FORWARDED_PROTO' => 'https', 'HTTP_X_FORWARDED_FOR' => '203.0.113.9'];

    $this->call('GET', 'http://localhost/_proxy', server: ['REMOTE_ADDR' => '10.0.1.5', ...$headers])->assertJson(['secure' => true, 'ip' => '203.0.113.9']);
    $this->call('GET', 'http://localhost/_proxy', server: ['REMOTE_ADDR' => '8.8.8.8', ...$headers])->assertJson(['secure' => false, 'ip' => '8.8.8.8']);
});

test('a due reminder is sent once even to someone who turned the bell off', function () {
    $class = Classroom::make();
    app(NotificationPreferences::class)->set($class->student, null, null, NotificationChannel::InApp, NotificationMode::Off);
    $class->run(fn () => $class->assignmentSection->update(['due_at' => now()->addHours(23)->addMinutes(30)]));

    expect(app(SendDueReminders::class)->handle())->toBe(1)
        ->and(app(SendDueReminders::class)->handle())->toBe(0);
});

test('unmuting a course goes back to the person\'s own settings', function () {
    $class = Classroom::make();
    $prefs = app(NotificationPreferences::class);
    $prefs->set($class->student, null, null, NotificationChannel::Email, NotificationMode::Digest);
    $url = $class->url("sections/{$class->section->id}/notifications");

    $this->actingAs($class->student)->patch($url, ['muted' => true]);
    expect($prefs->mode($class->student, $class->section->id, NotificationChannel::Email))->toBe(NotificationMode::Off);
    $this->patch($url, ['muted' => false]);
    expect($prefs->mode($class->student, $class->section->id, NotificationChannel::Email))->toBe(NotificationMode::Digest);
});

test('an account with coursework or a course is kept, with the reason, and stays signed in', function () {
    $class = Classroom::make();

    foreach ([$class->student, $class->instructor] as $user) {
        $this->actingAs($user)->get(route('profile.edit'))->assertInertia(fn ($p) => $p->whereNot('deleteBlocked', null));
        $this->delete(route('profile.destroy'), ['password' => 'password'])->assertRedirect()->assertSessionHas('inertia.flash_data.toast', fn ($t) => $t['type'] === 'error');
        $this->assertAuthenticatedAs($user);
        expect($user->fresh())->not->toBeNull();
    }
});

test('cancelling at Google returns to the sign-in page with a message', function () {
    Socialite::shouldReceive('driver->user')->andThrow(new InvalidStateException);

    $this->get(route('google.callback', ['error' => 'access_denied']))->assertRedirect(route('login'))->assertSessionHas('inertia.flash_data.toast');
    $this->actingAs(User::factory()->create())->get(route('google.callback'))->assertRedirect(route('google.settings'));
});

test('no way of writing an image loads one from another site', function (string $markdown) {
    expect(Markdown::toHtml($markdown))->not->toContain('<img')->not->toContain('src=');
})->with([
    'plain' => '![a](https://evil.test/p.png)',
    'with a title' => '![a](https://evil.test/p.png "t")',
    'other host, same path' => '![a](//evil.test/u/x/files/3)',
    'by reference' => "![a][r]\n\n[r]: https://evil.test/p.png 'x'",
    'inside a colour' => '![[a]{.red}](https://evil.test/p.png)',
    'query on an upload' => '![a](/u/x/files/3?next=https://evil.test)',
]);

test('an uploaded image with a title still shows', function () {
    expect(Markdown::toHtml('![a "b"](/u/x/files/3 "t")'))->toContain('<img src="/u/x/files/3" alt="a &quot;b&quot;"');
});

test('emails wait in the queue encrypted', function () {
    config(['queue.default' => 'database']);
    expect(is_subclass_of(SendEmail::class, ShouldBeEncrypted::class))->toBeTrue();

    $arguments = (new ReflectionClass(EmailMessage::class))->getConstructor()->getParameters();
    $values = collect($arguments)->reject->isOptional()->mapWithKeys(fn (ReflectionParameter $p) => [$p->getName() => (string) $p->getType() === 'array' ? ['reset_url' => 'secret-link'] : 'secret-link'])->all();
    SendEmail::dispatch(new EmailMessage(...$values), 1);

    expect(DB::table('jobs')->latest('id')->value('payload'))->not->toContain('secret-link');
});

test('one person can only have so many unfinished uploads, and old ones are cleaned up', function () {
    $class = Classroom::make();
    $upload = fn () => $this->actingAs($class->student)->postJson($class->url('uploads'), ['name' => 'a.pdf', 'size' => 1000, 'mime' => 'application/pdf']);
    $upload()->assertCreated();
    $class->run(function () use ($class) {
        for ($i = 1; $i < StartUpload::MAX_PENDING_FILES; $i++) {
            File::query()->create(['uploader_id' => $class->student->id, 'storage_key' => "k{$i}", 'original_name' => 'a.pdf', 'mime' => 'application/pdf', 'size' => 1, 'status' => 'pending', 'upload_id' => "u{$i}"]);
        }
    });
    $upload()->assertUnprocessable();
    expect(app(CleanUpUploads::class)->handle())->toBe(0);

    $this->travel(25)->hours();
    expect(app(CleanUpUploads::class)->handle())->toBe(StartUpload::MAX_PENDING_FILES);
    expect($class->run(fn () => File::query()->where('status', 'pending')->count()))->toBe(0);
    $upload()->assertCreated();
});

test('push subscriptions are only accepted for browsers\' own push services', function (string $endpoint, int $status) {
    $this->actingAs(User::factory()->create())->postJson('/push-subscriptions', ['endpoint' => $endpoint, 'keys' => ['p256dh' => 'k', 'auth' => 'a']])->assertStatus($status);
})->with([
    ['https://fcm.googleapis.com/fcm/send/x', 201],
    ['https://updates.push.services.mozilla.com/wpush/v2/x', 201],
    ['https://web.push.apple.com/x', 201],
    ['https://wns2-sg2p.notify.windows.com/w/?token=x', 201],
    ['http://fcm.googleapis.com/x', 422],
    ['https://169.254.169.254/latest', 422],
    ['https://fcm.googleapis.com.evil.test/x', 422],
    ['https://fcm.googleapis.com@evil.test/x', 422],
    ['https://fcm.googleapis.com:8443/x', 422],
]);
