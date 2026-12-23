<?php

namespace App\Modules\Submissions\Actions;

use App\Models\User;
use App\Modules\Assignments\Models\AssignmentSection;
use App\Modules\Integrations\Actions\PrepareDriveSnapshots;
use App\Modules\Integrations\Models\File;
use App\Modules\Submissions\Enums\SubmissionState;
use App\Modules\Submissions\Enums\Transition;
use App\Modules\Submissions\Models\Submission;
use App\Modules\Submissions\Models\SubmissionVersion;
use App\Modules\Submissions\Support\SubmissionStateMachine;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Turn in work (SUB-1 to SUB-6). Every submit is a new version; older ones stay.
 */
final class SubmitAssignment
{
    private const RECEIPT_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    public function __construct(
        private SubmissionStateMachine $machine,
        private EnsureSubmission $ensure,
        private PrepareDriveSnapshots $snapshots,
    ) {}

    /**
     * @param  list<int>  $fileIds  Files already uploaded completely (SUB-6).
     * @param  list<array{url: string, title?: string|null}>  $links
     */
    public function handle(
        AssignmentSection $as,
        User $student,
        ?string $text,
        array $fileIds = [],
        array $links = [],
        bool $confirmEmpty = false,
    ): SubmissionVersion {
        // Server time at the moment of the request, not the browser's clock (SUB-3, SUB-6).
        $submittedAt = CarbonImmutable::now();
        $text = trim((string) $text) ?: null;

        $files = File::query()->whereIn('id', $fileIds)->where('uploader_id', $student->id)->get();

        if ($files->count() !== count(array_unique($fileIds))) {
            throw ValidationException::withMessages(['files' => __('A file is missing. Upload it again before submitting.')]);
        }

        // Drive files are snapshotted after submit; uploads must be complete first (SUB-6).
        if ($files->contains(fn (File $f) => ! $f->isReady() && ! $f->isFromDrive())) {
            throw ValidationException::withMessages(['files' => __('Wait until every file finishes uploading, then submit.')]);
        }

        // SUB-2: warn before an empty submission.
        if ($files->isEmpty() && $links === [] && $text === null && ! $confirmEmpty) {
            throw ValidationException::withMessages(['empty' => __('Nothing is attached. Submit anyway?')]);
        }

        $driveFiles = $files->filter(fn (File $f) => $f->isFromDrive());
        $revisions = $this->snapshots->readRevisions($driveFiles, $student);
        $submission = $this->ensure->handle($as, $student);
        $transition = $submission->state === SubmissionState::Returned ? Transition::Resubmit : Transition::Submit;

        return DB::transaction(function () use ($submission, $transition, $student, $submittedAt, $text, $files, $links, $revisions) {
            $number = (int) SubmissionVersion::query()->where('submission_id', $submission->id)->max('number') + 1;

            $version = SubmissionVersion::query()->create([
                'submission_id' => $submission->id,
                'number' => $number,
                'submitted_at' => $submittedAt,
                'text_body' => $text,
                'receipt_code' => $this->receiptCode(),
            ]);

            $position = 0;
            foreach ($files as $file) {
                if ($file->isFromDrive()) {
                    // A fresh record per version, so each version keeps its own snapshot (P4).
                    $snapshot = $this->snapshots->handle($file, $revisions[$file->id]);
                    $version->attachments()->create(['kind' => 'drive', 'file_id' => $snapshot->id, 'title' => $file->original_name, 'position' => $position++]);

                    continue;
                }

                $version->attachments()->create(['kind' => 'file', 'file_id' => $file->id, 'title' => $file->original_name, 'position' => $position++]);
            }
            foreach ($links as $link) {
                $version->attachments()->create(['kind' => 'link', 'url' => $link['url'], 'title' => $link['title'] ?? null, 'position' => $position++]);
            }

            $this->machine->apply($submission, $transition, $student, meta: ['version' => $number], alongside: function (Submission $locked) use ($version) {
                $locked->current_version_id = $version->id;
            });

            return $version;
        });
    }

    /** Short, readable reference such as GL-7Q2K-9XWD (unique in the database). */
    private function receiptCode(): string
    {
        do {
            $chars = '';
            for ($i = 0; $i < 8; $i++) {
                $chars .= self::RECEIPT_ALPHABET[random_int(0, strlen(self::RECEIPT_ALPHABET) - 1)];
            }
            $code = 'GL-'.substr($chars, 0, 4).'-'.substr($chars, 4);
        } while (SubmissionVersion::query()->where('receipt_code', $code)->exists());

        return Str::upper($code);
    }
}
