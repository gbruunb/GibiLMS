<?php

namespace App\Modules\Integrations\Jobs;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Courses\Models\Enrollment;
use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\DriveCopy;
use App\Modules\Integrations\Models\File;
use App\Support\Tenancy\RestoreInstitution;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/**
 * Makes a personal copy of a Docs template for each student, with the
 * instructor's account, and gives each student edit access (spec step 2).
 * Students without a Google account get a failed row with the reason and can
 * upload a file instead (spec cases table).
 */
final class CopyDriveTemplate implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable;

    public int $tries = 3;

    /**
     * @param  list<int>|null  $userIds  Only these students (late joiners); null for the whole section.
     */
    public function __construct(public int $assignmentSectionId, public int $templateFileId, public ?array $userIds = null)
    {
        $this->onQueue('snapshots');
    }

    /**
     * @return list<object>
     */
    public function middleware(): array
    {
        return [new RestoreInstitution];
    }

    public function backoff(): int
    {
        return 120;
    }

    public function handle(GoogleDrive $drive): void
    {
        $as = AssignmentSection::query()->with('assignment')->findOrFail($this->assignmentSectionId);
        $template = File::query()->findOrFail($this->templateFileId);
        $owner = User::query()->find($template->drive_access_user_id)?->googleAccount;

        $students = Enrollment::query()->with('user')
            ->where('section_id', $as->section_id)->where('role', 'student')->where('status', 'active')
            ->when($this->userIds !== null, fn ($q) => $q->whereIn('user_id', $this->userIds ?? []))
            ->get();

        foreach ($students as $enrollment) {
            $copy = DriveCopy::query()->firstOrCreate([
                'assignment_section_id' => $as->id,
                'template_file_id' => $template->id,
                'user_id' => $enrollment->user_id,
            ]);

            if ($copy->status === 'ready') {
                continue;
            }

            try {
                if ($owner === null) {
                    throw new GoogleAccessRevoked('The instructor who added the template has not connected Google Drive.');
                }

                $made = $copy->drive_file_id
                    ? $drive->file($owner, $copy->drive_file_id)
                    : $drive->copy($owner, (string) $template->drive_file_id, "{$as->assignment->title} - {$enrollment->user->name}");
                $copy->update(['drive_file_id' => $made->id]);
                $drive->shareWithWriter($owner, $made->id, $enrollment->user->email);
                $copy->update(['status' => 'ready', 'error' => null]);
            } catch (GoogleAccessRevoked|DriveRequestFailed $e) {
                $copy->update(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 250)]);

                if ($e instanceof DriveRequestFailed && $e->retryable) {
                    throw $e;
                }
            }
        }
    }
}
