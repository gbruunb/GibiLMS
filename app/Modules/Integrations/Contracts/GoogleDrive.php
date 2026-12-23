<?php

namespace App\Modules\Integrations\Contracts;

use App\Modules\Integrations\Data\DriveFile;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\GoogleAccount;

/**
 * Drive with the drive.file scope: the app sees only files the user picked
 * in the Picker or files the app created (spec Google section).
 *
 * Every method may throw GoogleAccessRevoked or DriveRequestFailed.
 */
interface GoogleDrive
{
    /** Short-lived token for the browser Picker. */
    public function accessToken(GoogleAccount $account): string;

    /**
     * @throws GoogleAccessRevoked
     * @throws DriveRequestFailed
     */
    public function file(GoogleAccount $account, string $fileId): DriveFile;

    public function copy(GoogleAccount $account, string $fileId, string $name): DriveFile;

    /** Give one person edit access without Google's own email. */
    public function shareWithWriter(GoogleAccount $account, string $fileId, string $email): void;

    /**
     * PDF of a Google Docs/Sheets/Slides file, or the original bytes of any other file.
     *
     * @return array{content: string, mime: string, extension: string}
     */
    public function snapshot(GoogleAccount $account, DriveFile $file): array;
}
