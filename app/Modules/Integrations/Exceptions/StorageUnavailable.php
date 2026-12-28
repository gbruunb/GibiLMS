<?php

namespace App\Modules\Integrations\Exceptions;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/**
 * File storage refused the request. "Full" (507) means the storage provider
 * has no room left; anything else (503) is a passing outage.
 * Uploads are JSON requests, so the message reaches the person as written.
 */
final class StorageUnavailable extends RuntimeException
{
    public function __construct(public readonly bool $full, ?Throwable $previous = null)
    {
        parent::__construct($full ? 'File storage is full.' : 'File storage is not responding.', 0, $previous);
    }

    public static function full(?Throwable $previous = null): self
    {
        return new self(true, $previous);
    }

    public static function down(?Throwable $previous = null): self
    {
        return new self(false, $previous);
    }

    public function report(): void
    {
        // Somebody has to add space or check the storage provider.
        Log::critical($this->getMessage(), ['reason' => $this->getPrevious()?->getMessage()]);
    }

    public function render(): JsonResponse
    {
        return response()->json([
            'message' => $this->full
                ? __('The system\'s file storage is full. Contact your system administrator.')
                : __('File storage is not responding. Try again in a few minutes, or contact your system administrator if it keeps happening.'),
        ], $this->full ? 507 : 503);
    }
}
