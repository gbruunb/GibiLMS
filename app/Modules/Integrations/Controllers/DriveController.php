<?php

namespace App\Modules\Integrations\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Integrations\Actions\AttachDriveFile;
use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\DriveCopy;
use App\Modules\Integrations\Models\File;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * JSON endpoints for the Drive Picker button (resources/js/components/lms/drive-picker.tsx).
 */
final class DriveController extends Controller
{
    /** A short-lived token for the user's own Picker, plus the public Picker keys. */
    public function token(Request $request, GoogleDrive $drive): JsonResponse
    {
        $account = $request->user()->googleAccount;

        if ($account === null || ! $account->hasDrive()) {
            return response()->json(['message' => __('Connect Google Drive first.'), 'connectUrl' => route('google.drive.connect')], 409);
        }

        try {
            $token = $drive->accessToken($account);
        } catch (GoogleAccessRevoked) {
            return response()->json(['message' => __('Google access was removed. Connect Google Drive again.'), 'connectUrl' => route('google.drive.connect')], 409);
        } catch (DriveRequestFailed $e) {
            return response()->json(['message' => $e->getMessage()], 503);
        }

        return response()->json([
            'token' => $token,
            'developerKey' => config('services.google.picker_key'),
            'appId' => config('services.google.app_id'),
            'email' => $account->email,
        ]);
    }

    public function attach(Request $request, AttachDriveFile $attach): JsonResponse
    {
        $data = $request->validate(['drive_file_id' => ['required', 'string', 'max:200']]);
        $file = $attach->handle($request->user(), $data['drive_file_id']);

        return response()->json(['id' => $file->id, 'name' => $file->original_name, 'size' => $file->size, 'drive' => true], 201);
    }

    /** Attach the student's own Docs copy, made from the instructor's template. */
    public function attachCopy(Request $request, DriveCopy $copy): JsonResponse
    {
        abort_unless($copy->user_id === $request->user()->id && $copy->status === 'ready', 404);
        $template = $copy->template;

        $file = File::query()->create([
            'uploader_id' => $request->user()->id,
            'storage_key' => sprintf('institutions/%d/drive/%s', $copy->institution_id, Str::ulid()),
            'original_name' => $template->original_name,
            'mime' => $template->mime,
            'size' => 0,
            'status' => 'pending',
            'drive_file_id' => $copy->drive_file_id,
            // The copy belongs to the instructor's Drive; their token can read it.
            'drive_access_user_id' => $template->drive_access_user_id,
        ]);

        return response()->json(['id' => $file->id, 'name' => $file->original_name, 'size' => 0, 'drive' => true], 201);
    }

    /**
     * Grader check: has the student edited the real file since the snapshot?
     * (spec cases table: "หน้าตรวจแสดงว่าไฟล์จริงใหม่กว่า snapshot").
     */
    public function status(File $file, GoogleDrive $drive): JsonResponse
    {
        $this->authorize('view', $file);
        abort_unless($file->isFromDrive(), 404);
        $account = User::query()->find($file->drive_access_user_id)?->googleAccount;

        try {
            $live = $account ? $drive->file($account, (string) $file->drive_file_id) : null;
        } catch (GoogleAccessRevoked|DriveRequestFailed) {
            $live = null;
        }

        return response()->json([
            'snapshot' => $file->status,
            'error' => $file->snapshot_error,
            'liveUrl' => $file->driveUrl(),
            // Stored times have whole seconds; Drive sends milliseconds.
            'newer' => $live?->modifiedAt !== null && $file->drive_modified_at !== null && $live->modifiedAt->startOfSecond()->greaterThan($file->drive_modified_at),
            'checked' => $live !== null,
        ]);
    }
}
