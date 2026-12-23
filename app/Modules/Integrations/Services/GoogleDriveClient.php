<?php

namespace App\Modules\Integrations\Services;

use App\Modules\Integrations\Contracts\GoogleDrive;
use App\Modules\Integrations\Data\DriveFile;
use App\Modules\Integrations\Exceptions\DriveRequestFailed;
use App\Modules\Integrations\Exceptions\GoogleAccessRevoked;
use App\Modules\Integrations\Models\GoogleAccount;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Drive REST v3 over Laravel's HTTP client. Access tokens come from the stored
 * refresh token and are cached until shortly before they expire.
 */
final class GoogleDriveClient implements GoogleDrive
{
    private const API = 'https://www.googleapis.com/drive/v3';

    private const FIELDS = 'id,name,mimeType,version,modifiedTime,webViewLink,size';

    public function accessToken(GoogleAccount $account): string
    {
        if ($account->refresh_token === null || $account->revoked_at !== null) {
            throw new GoogleAccessRevoked('Google Drive is not connected for this account.');
        }

        /** @var string */
        return Cache::remember("google:token:{$account->id}", now()->addMinutes(50), function () use ($account) {
            try {
                $response = Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/token', [
                    'grant_type' => 'refresh_token',
                    'client_id' => config('services.google.client_id'),
                    'client_secret' => config('services.google.client_secret'),
                    'refresh_token' => $account->refresh_token,
                ]);
            } catch (ConnectionException $e) {
                throw new DriveRequestFailed('Google is unreachable: '.$e->getMessage(), retryable: true);
            }

            if ($response->json('error') === 'invalid_grant') {
                $account->update(['revoked_at' => now()]);

                throw new GoogleAccessRevoked('Google access was removed. Connect Google Drive again.');
            }

            if (! $response->successful()) {
                throw new DriveRequestFailed('Token refresh failed: HTTP '.$response->status(), retryable: $response->serverError());
            }

            return (string) $response->json('access_token');
        });
    }

    public function file(GoogleAccount $account, string $fileId): DriveFile
    {
        return DriveFile::fromApi($this->json($this->call($account, fn (PendingRequest $h) => $h->get(self::API.'/files/'.rawurlencode($fileId), [
            'fields' => self::FIELDS,
            'supportsAllDrives' => 'true',
        ]))));
    }

    public function copy(GoogleAccount $account, string $fileId, string $name): DriveFile
    {
        return DriveFile::fromApi($this->json($this->call($account, fn (PendingRequest $h) => $h->post(
            self::API.'/files/'.rawurlencode($fileId).'/copy?fields='.self::FIELDS.'&supportsAllDrives=true',
            ['name' => $name],
        ))));
    }

    public function shareWithWriter(GoogleAccount $account, string $fileId, string $email): void
    {
        $this->call($account, fn (PendingRequest $h) => $h->post(
            self::API.'/files/'.rawurlencode($fileId).'/permissions?sendNotificationEmail=false&supportsAllDrives=true',
            ['type' => 'user', 'role' => 'writer', 'emailAddress' => $email],
        ));
    }

    public function snapshot(GoogleAccount $account, DriveFile $file): array
    {
        if ($file->isGoogleWorkspace()) {
            // Drive limits exports to 10 MB; larger Docs fail with exportSizeLimitExceeded
            // (spike S4 in docs/deployment.md measures real files).
            $response = $this->call($account, fn (PendingRequest $h) => $h->timeout(120)->get(self::API.'/files/'.rawurlencode($file->id).'/export', ['mimeType' => 'application/pdf']));

            return ['content' => $response->body(), 'mime' => 'application/pdf', 'extension' => 'pdf'];
        }

        $response = $this->call($account, fn (PendingRequest $h) => $h->timeout(300)->get(self::API.'/files/'.rawurlencode($file->id), ['alt' => 'media', 'supportsAllDrives' => 'true']));
        $extension = pathinfo($file->name, PATHINFO_EXTENSION) ?: 'bin';

        return ['content' => $response->body(), 'mime' => $file->mimeType, 'extension' => $extension];
    }

    /**
     * @param  callable(PendingRequest): Response  $request
     */
    private function call(GoogleAccount $account, callable $request): Response
    {
        try {
            $response = $request(Http::withToken($this->accessToken($account))->acceptJson()->timeout(30));
        } catch (ConnectionException $e) {
            throw new DriveRequestFailed('Google Drive is unreachable: '.$e->getMessage(), retryable: true);
        }

        if ($response->status() === 401) {
            Cache::forget("google:token:{$account->id}");

            throw new DriveRequestFailed('Google token expired.', retryable: true);
        }

        if (! $response->successful()) {
            $reason = (string) ($response->json('error.errors.0.reason') ?? $response->json('error.message') ?? 'HTTP '.$response->status());

            throw new DriveRequestFailed("Google Drive refused the request: {$reason}", retryable: $response->status() === 429 || $response->serverError());
        }

        return $response;
    }

    /**
     * @return array<string, mixed>
     */
    private function json(Response $response): array
    {
        /** @var array<string, mixed> */
        return $response->json() ?? [];
    }
}
