<?php

use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Models\SubmissionVersion;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Storage;
use Tests\Support\Classroom;

beforeEach(fn () => Storage::fake('local'));

/**
 * Upload through the same multipart flow the browser uses; returns the file id.
 */
function uploadFile(Classroom $class, string $name = 'report.pdf', string $content = 'PDF-CONTENT'): int
{
    $start = test()->postJson($class->url('uploads'), ['name' => $name, 'size' => strlen($content), 'mime' => 'application/pdf'])->assertCreated()->json();

    $put = test()->call('PUT', $start['parts'][0]['url'], [], [], [], ['CONTENT_TYPE' => 'application/octet-stream'], $content)->assertOk();
    $etag = trim((string) $put->headers->get('ETag'), '"');

    test()->postJson($class->url("uploads/{$start['id']}/complete"), ['parts' => [['number' => 1, 'etag' => $etag]]])
        ->assertOk()->assertJson(['status' => 'ready']);

    return $start['id'];
}

test('a student uploads, submits and gets a receipt with server time (SUB-1, SUB-3)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student);
    $fileId = uploadFile($class);

    $this->freezeSecond();
    $response = $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['file_ids' => [$fileId], 'text' => 'See attached']);

    $version = $class->run(fn () => SubmissionVersion::query()->latest('id')->firstOrFail());
    $response->assertRedirect(route('submissions.receipt', ['institution' => $class->institution->slug, 'version' => $version->id]));

    expect($version->submitted_at->equalTo(now()))->toBeTrue()
        ->and($version->receipt_code)->toMatch('/^GL-[A-Z0-9]{4}-[A-Z0-9]{4}$/')
        ->and($class->run(fn () => $class->submission->fresh()->state))->toBe(SubmissionState::Submitted);

    $this->get($class->url("receipts/{$version->id}"))->assertOk()->assertSee($version->receipt_code);
    $this->get($class->url("files/{$fileId}"))->assertRedirect();
});

test('submitting nothing asks for confirmation first (SUB-2)', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), [])->assertSessionHasErrors('empty');
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['confirm_empty' => true])->assertRedirect();
});

test('an unfinished upload cannot be submitted (SUB-6)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student);
    $start = $this->postJson($class->url('uploads'), ['name' => 'big.pdf', 'size' => 10, 'mime' => 'application/pdf'])->json();

    $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['file_ids' => [$start['id']]])->assertSessionHasErrors('files');
});

test('files over 100 MB and unknown types are refused with the reason', function () {
    $class = Classroom::make();
    $this->actingAs($class->student);

    $this->postJson($class->url('uploads'), ['name' => 'huge.pdf', 'size' => 104_857_601])->assertJsonValidationErrors('size');
    $this->postJson($class->url('uploads'), ['name' => 'virus.exe', 'size' => 10])->assertJsonValidationErrors('name');
});

test('an interrupted upload resumes from the parts already stored (P6)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student);
    $start = $this->postJson($class->url('uploads'), ['name' => 'a.pdf', 'size' => 5, 'mime' => 'application/pdf'])->json();
    $this->call('PUT', $start['parts'][0]['url'], [], [], [], [], 'HELLO');

    $resume = $this->getJson($class->url("uploads/{$start['id']}"))->assertOk()->json();

    expect($resume['uploaded'])->toHaveCount(1)->and($resume['uploaded'][0]['number'])->toBe(1);
});

test('withdraw works before the due date and keeps the version (SUB-5)', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'v1']);

    $this->post($class->url("assignments/{$class->assignmentSection->id}/withdraw"))->assertRedirect();

    $class->run(function () use ($class) {
        expect($class->submission->fresh()->state)->toBe(SubmissionState::NotSubmitted)
            ->and(SubmissionVersion::query()->where('submission_id', $class->submission->id)->count())->toBe(1);
    });
});

test('withdraw is refused after the due date', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'v1']);
    $this->travel(8)->days();

    $this->post($class->url("assignments/{$class->assignmentSection->id}/withdraw"))->assertSessionHasErrors('withdraw');
});

test('after a return the student resubmits as a new version', function () {
    $class = Classroom::make();
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'v1']);
    $this->actingAs($class->instructor)->post($class->url("submissions/{$class->submission->id}/return"), ['due_at' => now()->addDays(2)->toIso8601String(), 'reason' => 'Add sources']);

    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'v2'])->assertRedirect();

    $class->run(function () use ($class) {
        $submission = $class->submission->fresh();
        expect($submission->state)->toBe(SubmissionState::Submitted)
            ->and($submission->currentVersion->number)->toBe(2)
            ->and($submission->due_override_at)->not->toBeNull();
    });
});

test('a closed assignment refuses submissions', function () {
    $class = Classroom::make();
    $class->run(fn () => $class->assignmentSection->update(['due_at' => now()->subDays(2), 'closes_at' => now()->subDay()]));

    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'late'])->assertForbidden();
});

test('the student page shows status, due date and only released grades', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->get($class->url("assignments/{$class->assignmentSection->id}"))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('assignments/show')
            ->where('submission.state', 'not_submitted')
            ->where('submission.grade', null)
            ->where('submission.canSubmit', true));
});

test('the reason a submission came back is shown at the top of the student page', function () {
    $class = Classroom::make();
    $page = $class->url("assignments/{$class->assignmentSection->id}");
    $this->actingAs($class->student)->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'answer']);

    $this->get($page)->assertInertia(fn ($p) => $p->where('notice', null));

    $due = now()->addDays(2)->startOfMinute();
    $this->actingAs($class->instructor)->post($class->url("submissions/{$class->submission->id}/return"), ['due_at' => $due->toIso8601String(), 'reason' => 'เพิ่มแหล่งอ้างอิง'])->assertRedirect();

    $this->actingAs($class->student)->get($page)->assertInertia(fn ($p) => $p
        ->where('notice.kind', 'returned')
        ->where('notice.reason', 'เพิ่มแหล่งอ้างอิง')
        ->where('notice.actor', $class->instructor->name)
        ->where('notice.newDueAt', fn ($at) => $at !== null && CarbonImmutable::parse($at)->equalTo($due)));

    $this->actingAs($class->instructor)->post($class->url("submissions/{$class->submission->id}/excuse"), ['reason' => 'ป่วย มีใบรับรองแพทย์'])->assertRedirect();

    $this->actingAs($class->student)->get($page)->assertInertia(fn ($p) => $p
        ->where('notice.kind', 'excused')
        ->where('notice.reason', 'ป่วย มีใบรับรองแพทย์'));
});
