<?php

namespace App\Modules\Integrations\Models;

use App\Support\Tenancy\BelongsToInstitution;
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
 */
#[Fillable(['uploader_id', 'storage_key', 'original_name', 'mime', 'size', 'sha256', 'status', 'upload_id'])]
#[Hidden(['storage_key', 'upload_id'])]
class File extends Model
{
    use BelongsToInstitution;

    public const MAX_BYTES = 104_857_600;

    public function isReady(): bool
    {
        return $this->status === 'ready';
    }
}
