<?php

use App\Models\User;
use App\Modules\Courses\Actions\CreateInvitation;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Invitation;
use App\Modules\Institutions\Models\InstitutionMember;
use App\Modules\Integrations\Contracts\EmailSender;
use Illuminate\Http\UploadedFile;
use Tests\Support\Classroom;

function importRoster(Classroom $class, string $csv): array
{
    test()->actingAs($class->instructor)->post($class->url("sections/{$class->section->id}/import"), ['file' => UploadedFile::fake()->createWithContent('roster.csv', $csv)])->assertRedirect();

    return session('importResult');
}

/** Sends the invitation and returns the token from its email. */
function inviteToken(Classroom $class, string $email, string $role = 'ta'): string
{
    $class->run(fn () => app(CreateInvitation::class)->handle($email, $role, $role === 'institution_admin' ? null : $class->section, $class->instructor->id));
    $sent = app(EmailSender::class)->sent;

    return str(end($sent)->variables['invite_url'])->afterLast('/')->toString();
}

test('an account with an unverified email is invited, not enrolled', function () {
    $class = Classroom::make();
    $user = User::factory()->unverified()->create(['email' => 'claimed@example.com']);

    expect(importRoster($class, "email\nclaimed@example.com\n"))->toMatchArray(['enrolled' => 0, 'invited' => 1]);
    expect($class->run(fn () => Enrollment::query()->where('user_id', $user->id)->exists()))->toBeFalse();
});

test('importing the file again updates open invitations instead of sending more', function () {
    $class = Classroom::make();

    expect(importRoster($class, "email,student_code\nnew@example.com,6501\n"))->toMatchArray(['invited' => 1, 'waiting' => 0]);
    expect(importRoster($class, "email,first_name,last_name,student_code\nnew@example.com,New,Person,6502\n"))->toMatchArray(['invited' => 0, 'waiting' => 1]);

    expect($class->run(fn () => Invitation::query()->where('email', 'new@example.com')->get()))->toHaveCount(1)->first()->student_code->toBe('6502')->first()->name->toBe('New Person');
});

test('the student code from the file is set when the person accepts', function () {
    $class = Classroom::make();
    importRoster($class, "email,student_code\nnew@example.com,6501\n");
    $sent = app(EmailSender::class)->sent;
    $user = User::factory()->create(['email' => 'new@example.com']);

    $this->actingAs($user)->post(route('invite.accept', ['token' => str(end($sent)->variables['invite_url'])->afterLast('/')->toString()]))->assertRedirect();

    expect($class->run(fn () => InstitutionMember::query()->where('user_id', $user->id)->value('student_code')))->toBe('6501');
});

test('errors name the row in the file, blank lines included', function () {
    $class = Classroom::make();

    expect(importRoster($class, "\nemail\n\nok@example.com\n\nnot-an-email\n")['errors'][0]['row'])->toBe(6);
});

test('a forwarded invitation works only for the address it was sent to', function (string $role) {
    $class = Classroom::make();
    $token = inviteToken($class, 'invited@example.com', $role);
    $other = User::factory()->create();

    $this->actingAs($other)->get(route('invite.show', ['token' => $token]))->assertInertia(fn ($p) => $p->where('invitation.emailMatches', false));
    $this->post(route('invite.accept', ['token' => $token]))->assertSessionHasErrors('token');
    expect($class->run(fn () => InstitutionMember::query()->where('user_id', $other->id)->exists()))->toBeFalse();

    $this->actingAs(User::factory()->create(['email' => 'invited@example.com']))->post(route('invite.accept', ['token' => $token]))->assertSessionHasNoErrors()->assertRedirect();
})->with(['ta', 'institution_admin']);

test('an invitation to a suspended institution cannot be accepted', function () {
    $class = Classroom::make();
    $token = inviteToken($class, 'invited@example.com');
    $class->institution->update(['status' => 'suspended']);

    $this->actingAs(User::factory()->create(['email' => 'invited@example.com']))->post(route('invite.accept', ['token' => $token]))->assertSessionHasErrors('token');
});

test('a cancelled invitation stops working', function () {
    $class = Classroom::make();
    $token = inviteToken($class, 'invited@example.com');
    $id = $class->run(fn () => Invitation::query()->value('id'));
    $url = $class->url("sections/{$class->section->id}/invitations/{$id}");

    $this->actingAs($class->student)->delete($url)->assertForbidden();
    $this->actingAs($class->instructor)->delete($url)->assertRedirect();
    $this->actingAs(User::factory()->create(['email' => 'invited@example.com']))->post(route('invite.accept', ['token' => $token]))->assertSessionHasErrors('token');
});

test('an admin sees and cancels open admin invitations', function () {
    $class = Classroom::make();
    $token = inviteToken($class, 'boss@example.com', 'institution_admin');
    $id = $class->run(fn () => Invitation::query()->value('id'));

    $this->actingAs($class->instructor)->delete($class->url("admin/invitations/{$id}"))->assertForbidden();
    $this->actingAs($class->admin)->get($class->url('admin/members'))->assertInertia(fn ($p) => $p->where('invitations.0.email', 'boss@example.com'));
    $this->delete($class->url("admin/invitations/{$id}"))->assertRedirect();
    $this->actingAs(User::factory()->create(['email' => 'boss@example.com']))->post(route('invite.accept', ['token' => $token]))->assertSessionHasErrors('token');
});
