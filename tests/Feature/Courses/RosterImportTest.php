<?php

use App\Models\User;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Courses\Models\Invitation;
use Illuminate\Http\UploadedFile;
use Tests\Support\Classroom;

test('CSV import enrolls known users, invites new ones and reports bad rows (CLS-2)', function () {
    $class = Classroom::make();
    $known = User::factory()->create(['email' => 'known@example.com']);

    $csv = "\u{FEFF}email,first_name,last_name,student_code\n"
        ."known@example.com,Known,Person,6501\n"
        ."new@example.com,New,Person,6502\n"
        ."not-an-email,Bad,Row,6503\n"
        ."known@example.com,Again,Twice,6504\n"
        .",No,Email,6505\n";

    $this->actingAs($class->instructor)
        ->post($class->url("sections/{$class->section->id}/import"), ['file' => UploadedFile::fake()->createWithContent('roster.csv', $csv)])
        ->assertRedirect()
        ->assertSessionHas('importResult', fn ($r) => $r['enrolled'] === 1 && $r['invited'] === 1
            && collect($r['errors'])->pluck('row')->all() === [4, 5, 6]
            && $r['errors'][2]['reason'] === __('No email in this row.'));

    $class->run(function () use ($class, $known) {
        expect(Enrollment::query()->where('section_id', $class->section->id)->where('user_id', $known->id)->exists())->toBeTrue()
            ->and(Invitation::query()->where('email', 'new@example.com')->exists())->toBeTrue();
    });
});

test('a CSV without an email column is rejected with the reason', function () {
    $class = Classroom::make();

    $this->actingAs($class->instructor)
        ->post($class->url("sections/{$class->section->id}/import"), ['file' => UploadedFile::fake()->createWithContent('roster.csv', "name\nSomeone\n")])
        ->assertSessionHas('importResult', fn ($r) => $r['errors'][0]['row'] === 1);
});
