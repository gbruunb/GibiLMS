<?php

namespace App\Modules\Integrations\Actions;

use App\Models\User;
use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\File;
use App\Support\Tenancy\Tenancy;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Registers a file the user picked in Google Picker (SUB-1). Nothing is copied
 * yet: the snapshot is taken when the work is submitted (spec step 4).
 */
final class AttachDriveFile
{
    public function __construct(private GoogleDrive $drive) {}

    public function handle(User $user, string $driveFileId): File
    {
        $account = $user->googleAccount;

        if ($account === null || ! $account->hasDrive()) {
            throw ValidationException::withMessages(['drive' => __('Connect Google Drive first.')]);
        }

        try {
            $file = $this->drive->file($account, $driveFileId);
        } catch (GoogleAccessRevoked) {
            throw ValidationException::withMessages(['drive' => __('Google access was removed. Connect Google Drive again.')]);
        } catch (DriveRequestFailed $e) {
            throw ValidationException::withMessages(['drive' => $e->getMessage()]);
        }

        return File::query()->create([
            'uploader_id' => $user->id,
            'storage_key' => sprintf('institutions/%d/drive/%s', Tenancy::id(), Str::ulid()),
            'original_name' => $file->name,
            'mime' => $file->mimeType,
            'size' => $file->size ?? 0,
            'status' => 'pending',
            'drive_file_id' => $file->id,
            'drive_revision_id' => $file->version,
            'drive_modified_at' => $file->modifiedAt,
            'drive_access_user_id' => $user->id,
        ]);
    }
}
