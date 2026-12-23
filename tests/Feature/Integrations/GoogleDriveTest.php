<?php

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Jobs\SnapshotDriveFile;
use App\Modules\Integrations\Models\DriveCopy;
use App\Modules\Integrations\Models\File;
use App\Modules\Integrations\Models\GoogleAccount;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Models\SubmissionVersion;
use Illuminate\Support\Facades\Storage;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use Tests\Support\Classroom;
use Tests\Support\FakeGoogleDrive;

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

beforeEach(function () {
    Storage::fake('local');
    $this->drive = new FakeGoogleDrive;
    app()->instance(GoogleDrive::class, $this->drive);
});

function connectDrive(User $user, ?string $sub = null): GoogleAccount
{
    return GoogleAccount::query()->create([
        'user_id' => $user->id,
        'google_sub' => $sub ?? 'sub-'.$user->id,
        'email' => $user->email,
        'refresh_token' => 'refresh',
        'scopes' => ['openid', DRIVE_SCOPE],
        'drive_connected_at' => now(),
    ]);
}

function pickFromDrive(Classroom $class, User $user, string $driveId): int
{
    return test()->actingAs($user)->postJson($class->url('drive/files'), ['drive_file_id' => $driveId])->assertCreated()->json('id');
}

test('connecting Drive asks for drive.file separately and stores the refresh token', function () {
    $user = User::factory()->create();
    connectDrive($user, 'sub-x')->update(['refresh_token' => null, 'scopes' => ['openid']]);

    $google = (new SocialiteUser)->setRaw(['email_verified' => true])->map(['id' => 'sub-x', 'email' => 'me@gmail.com'])
        ->setRefreshToken('new-refresh')->setApprovedScopes(['openid', DRIVE_SCOPE]);
    Socialite::shouldReceive('driver->user')->andReturn($google);

    $this->actingAs($user)->withSession(['google.drive' => true])->get(route('google.callback'))->assertRedirect(route('google.settings'));

    expect($user->fresh()->googleAccount->hasDrive())->toBeTrue()
        ->and($user->fresh()->googleAccount->refresh_token)->toBe('new-refresh');
});

test('Drive must be connected with the same Google account that is linked (P5)', function () {
    $user = User::factory()->create();
    connectDrive($user, 'sub-linked');

    $google = (new SocialiteUser)->setRaw([])->map(['id' => 'sub-other', 'email' => 'other@gmail.com'])->setApprovedScopes([DRIVE_SCOPE]);
    Socialite::shouldReceive('driver->user')->andReturn($google);

    $this->actingAs($user)->withSession(['google.drive' => true])->get(route('google.callback'))->assertSessionHasErrors('google');
});

test('a picked Drive file is submitted, snapshotted to PDF and keeps its revision (P4, spec steps 3 to 5)', function () {
    $class = Classroom::make();
    connectDrive($class->student);
    $doc = $this->drive->add('My essay');
    $fileId = pickFromDrive($class, $class->student, $doc->id);

    $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['file_ids' => [$fileId]])->assertRedirect();

    $class->run(function () use ($class) {
        expect($class->submission->fresh()->state)->toBe(SubmissionState::Submitted);
        $snapshot = SubmissionVersion::query()->latest('id')->first()->attachments()->first()->file;
        expect($snapshot->status)->toBe('ready')
            ->and($snapshot->mime)->toBe('application/pdf')
            ->and($snapshot->drive_revision_id)->toBe('1')
            ->and($snapshot->original_name)->toBe('My essay.pdf');
    });

    // The student still owns and can edit the real file; nothing was transferred.
    expect($this->drive->shares)->toBe([]);
});

test('the grader sees when the real file is newer than the snapshot', function () {
    $class = Classroom::make();
    connectDrive($class->student);
    $doc = $this->drive->add();
    $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['file_ids' => [pickFromDrive($class, $class->student, $doc->id)]]);
    $snapshotId = $class->run(fn () => SubmissionVersion::query()->latest('id')->first()->attachments()->first()->file_id);

    $this->actingAs($class->instructor)->getJson($class->url("files/{$snapshotId}/drive-status"))->assertJson(['newer' => false, 'checked' => true]);
    $this->drive->touch($doc->id);
    $this->getJson($class->url("files/{$snapshotId}/drive-status"))->assertJson(['newer' => true]);
});

test('a snapshot that keeps failing still counts as submitted and the student is told', function () {
    $class = Classroom::make();
    connectDrive($class->student);
    $doc = $this->drive->add();
    $fileId = pickFromDrive($class, $class->student, $doc->id);
    $this->drive->revoked = [$class->student->googleAccount->id];

    $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['file_ids' => [$fileId]]);

    $class->run(function () use ($class) {
        expect($class->submission->fresh()->state)->toBe(SubmissionState::Submitted);
        expect(File::query()->where('status', 'failed')->count())->toBe(1);
    });
    expect($class->student->notifications()->where('data->kind', 'snapshot_failed')->count())->toBe(1);
});

test('a temporary Google error is retried by the queue', function () {
    $class = Classroom::make();
    connectDrive($class->student);
    $doc = $this->drive->add();
    $file = $class->run(fn () => File::query()->create(['uploader_id' => $class->student->id, 'storage_key' => 'institutions/'.$class->institution->id.'/snapshots/x', 'original_name' => 'x', 'mime' => 'application/pdf', 'size' => 0, 'status' => 'pending', 'drive_file_id' => $doc->id, 'drive_access_user_id' => $class->student->id]));
    $this->drive->failSnapshots = 1;

    expect(fn () => $class->run(fn () => app()->call([new SnapshotDriveFile($file->id), 'handle'])))->toThrow(DriveRequestFailed::class);
    $class->run(fn () => app()->call([new SnapshotDriveFile($file->id), 'handle']));

    expect($class->run(fn () => $file->fresh()->status))->toBe('ready');
});

test('after revoking Google, attaching asks to reconnect but old snapshots still open', function () {
    $class = Classroom::make();
    connectDrive($class->student);
    $doc = $this->drive->add();
    $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['file_ids' => [pickFromDrive($class, $class->student, $doc->id)]]);
    $snapshotId = $class->run(fn () => SubmissionVersion::query()->latest('id')->first()->attachments()->first()->file_id);

    $this->drive->revoked = [$class->student->googleAccount->id];

    $this->postJson($class->url('drive/files'), ['drive_file_id' => $doc->id])->assertJsonValidationErrors('drive');
    $this->get($class->url("files/{$snapshotId}"))->assertRedirect();
});

test('without Google the Drive endpoints say to connect, and uploads still work', function () {
    $class = Classroom::make();

    $this->actingAs($class->student)->getJson('/google/drive/token')->assertStatus(409)->assertJsonStructure(['connectUrl']);
    $this->postJson($class->url('drive/files'), ['drive_file_id' => 'x'])->assertJsonValidationErrors('drive');
    $this->post($class->url("assignments/{$class->assignmentSection->id}/submit"), ['text' => 'typed answer'])->assertRedirect();
});

test('publishing a copy-per-student template gives each student an editable copy (spec step 2)', function () {
    $class = Classroom::make();
    connectDrive($class->instructor);
    $template = $this->drive->add('Lab sheet');
    $templateFileId = pickFromDrive($class, $class->instructor, $template->id);

    $this->actingAs($class->instructor)->post($class->url("courses/{$class->course->id}/assignments"), [
        'title' => 'Lab with template',
        'drive_materials' => [['file_id' => $templateFileId, 'mode' => 'copy']],
        'targets' => [['section_id' => $class->section->id]],
    ])->assertRedirect();

    $copy = $class->run(fn () => DriveCopy::query()->where('user_id', $class->student->id)->first());
    expect($copy->status)->toBe('ready')
        ->and($this->drive->shares)->toContain(['file' => $copy->drive_file_id, 'email' => $class->student->email])
        ->and($this->drive->files[$copy->drive_file_id]->name)->toContain($class->student->first_name);

    // The student attaches their copy; the instructor's account reads it for the snapshot.
    $as = $class->run(fn () => AssignmentSection::query()->where('section_id', $class->section->id)->latest('id')->first());
    $attached = $this->actingAs($class->student)->postJson($class->url("drive/copies/{$copy->id}"))->assertCreated()->json('id');
    $this->post($class->url("assignments/{$as->id}/submit"), ['file_ids' => [$attached]])->assertRedirect();

    expect($class->run(fn () => SubmissionVersion::query()->latest('id')->first()->attachments()->first()->file->status))->toBe('ready');
});

test('a student cannot attach someone else\'s copy', function () {
    $class = Classroom::make();
    $copy = $class->run(fn () => DriveCopy::query()->create(['assignment_section_id' => $class->assignmentSection->id, 'template_file_id' => File::query()->create(['storage_key' => 'institutions/'.$class->institution->id.'/t', 'original_name' => 't', 'mime' => 'x', 'size' => 0, 'status' => 'pending', 'drive_file_id' => 'd'])->id, 'user_id' => $class->ta->id, 'drive_file_id' => 'c', 'status' => 'ready']));

    $this->actingAs($class->student)->postJson($class->url("drive/copies/{$copy->id}"))->assertNotFound();
});
