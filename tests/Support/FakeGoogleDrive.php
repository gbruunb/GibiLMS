<?php

namespace Tests\Support;

use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Data\DriveFile;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\GoogleAccount;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;

/** In-memory Drive for tests. */
final class FakeGoogleDrive implements GoogleDrive
{
    /** @var array<string, DriveFile> */
    public array $files = [];

    /** @var list<array{file: string, email: string}> */
    public array $shares = [];

    /** @var list<int> Google account ids treated as revoked. */
    public array $revoked = [];

    public int $failSnapshots = 0;

    public function add(string $name = 'Report', string $mime = 'application/vnd.google-apps.document'): DriveFile
    {
        $file = new DriveFile('drv_'.Str::random(8), $name, $mime, '1', CarbonImmutable::now()->subHour(), null, null);

        return $this->files[$file->id] = $file;
    }

    /** Simulates the student editing the real file. */
    public function touch(string $id): void
    {
        $f = $this->files[$id];
        $this->files[$id] = new DriveFile($f->id, $f->name, $f->mimeType, (string) ((int) $f->version + 1), CarbonImmutable::now()->addMinute(), null, null);
    }

    public function accessToken(GoogleAccount $account): string
    {
        $this->guard($account);

        return 'token-'.$account->id;
    }

    public function file(GoogleAccount $account, string $fileId): DriveFile
    {
        $this->guard($account);

        return $this->files[$fileId] ?? throw new DriveRequestFailed('notFound', retryable: false);
    }

    public function copy(GoogleAccount $account, string $fileId, string $name): DriveFile
    {
        $this->guard($account);
        $copy = $this->add($name, $this->files[$fileId]->mimeType);

        return $copy;
    }

    public function shareWithWriter(GoogleAccount $account, string $fileId, string $email): void
    {
        $this->guard($account);
        $this->shares[] = ['file' => $fileId, 'email' => $email];
    }

    public function snapshot(GoogleAccount $account, DriveFile $file): array
    {
        $this->guard($account);

        if ($this->failSnapshots > 0) {
            $this->failSnapshots--;

            throw new DriveRequestFailed('backendError', retryable: true);
        }

        return ['content' => "%PDF {$file->name} v{$file->version}", 'mime' => 'application/pdf', 'extension' => 'pdf'];
    }

    private function guard(GoogleAccount $account): void
    {
        if (in_array($account->id, $this->revoked, true)) {
            throw new GoogleAccessRevoked('revoked');
        }
    }
}
