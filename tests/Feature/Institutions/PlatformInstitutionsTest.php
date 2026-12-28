<?php

use App\Models\User;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Institutions\Models\Institution;
use App\Modules\Integrations\Contracts\EmailSender;
use App\Support\Tenancy\Tenancy;
use Tests\Support\Classroom;

/*
 * The platform admin adds a university and invites its first admin
 * (spec role table). Nobody else, an institution admin included, may.
 */

function platformAdmin(): User
{
    $user = User::factory()->create();
    $user->forceFill(['is_platform_admin' => true])->save();

    return $user;
}

test('a platform admin adds a university and its first admin is invited by email', function () {
    $this->actingAs(platformAdmin())->post('/platform/institutions', ['name' => 'Rajamangala Test', 'slug' => 'rmt', 'admin_email' => ' Head@RMT.example '])->assertRedirect()->assertSessionHasNoErrors();

    $institution = Institution::query()->where('slug', 'rmt')->sole();
    expect($institution->only('name', 'status', 'locale'))->toBe(['name' => 'Rajamangala Test', 'status' => 'active', 'locale' => 'th']);

    $invitation = Tenancy::run($institution, fn () => Invitation::query()->sole());
    expect($invitation->only('email', 'role', 'section_id'))->toBe(['email' => 'head@rmt.example', 'role' => 'institution_admin', 'section_id' => null]);

    $mail = collect(app(EmailSender::class)->sent)->where('template', 'course_invite')->sole();
    expect($mail->email)->toBe('head@rmt.example')
        ->and($mail->variables['institution_name'])->toBe('Rajamangala Test');
});

test('the web address of a university is short, lowercase and not taken', function (string $slug) {
    Institution::factory()->create(['slug' => 'taken']);

    $this->actingAs(platformAdmin())->post('/platform/institutions', ['name' => 'X', 'slug' => $slug, 'admin_email' => 'a@example.test'])->assertSessionHasErrors('slug');
    expect(Institution::query()->count())->toBe(1);
})->with(['taken', 'UPPER', 'has space', 'ไทย', str_repeat('a', 51)]);

test('an institution admin or anyone else cannot open the platform page or add a university', function () {
    $class = Classroom::make();

    foreach ([$class->admin, $class->instructor] as $user) {
        $this->actingAs($user)->get('/platform/institutions')->assertForbidden();
        $this->post('/platform/institutions', ['name' => 'X', 'slug' => 'x', 'admin_email' => 'a@example.test'])->assertForbidden();
    }

    expect(Institution::query()->where('slug', 'x')->exists())->toBeFalse();
});

test('a guest gets 401 (D3)', function () {
    $this->get('/platform/institutions')->assertUnauthorized();
});
