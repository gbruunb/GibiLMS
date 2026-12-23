<?php

namespace App\Modules\Integrations\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $institution_id
 * @property int|null $uploader_id
 * @property string $storage_key
 * @property string $original_name
 * @property string $mime
 * @property int $size
 * @property string|null $sha256
 * @property string $status
 * @property string|null $upload_id
 * @property string|null $drive_file_id
 * @property string|null $drive_revision_id
 * @property int|null $drive_access_user_id
 * @property CarbonImmutable|null $drive_modified_at
 * @property string|null $snapshot_error
 */
#[Fillable(['uploader_id', 'storage_key', 'original_name', 'mime', 'size', 'sha256', 'status', 'upload_id', 'drive_file_id', 'drive_revision_id', 'drive_access_user_id', 'drive_modified_at', 'snapshot_error'])]
#[Hidden(['storage_key', 'upload_id'])]
class File extends Model
{
    use BelongsToInstitution;

    public const MAX_BYTES = 104_857_600;

    protected function casts(): array
    {
        return ['drive_modified_at' => 'datetime'];
    }

    public function isReady(): bool
    {
        return $this->status === 'ready';
    }

    public function isFromDrive(): bool
    {
        return $this->drive_file_id !== null;
    }

    public function driveUrl(): ?string
    {
        return $this->drive_file_id ? 'https://drive.google.com/open?id='.rawurlencode($this->drive_file_id) : null;
    }
}
