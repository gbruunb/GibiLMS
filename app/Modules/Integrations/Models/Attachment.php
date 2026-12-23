<?php

namespace App\Modules\Integrations\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * @property int $id
 * @property string $kind
 * @property int|null $file_id
 * @property string|null $url
 * @property string|null $title
 * @property int $position
 * @property string|null $drive_mode
 * @property-read File|null $file
 */
#[Fillable(['kind', 'file_id', 'url', 'title', 'attachable_type', 'attachable_id', 'position', 'drive_mode'])]
class Attachment extends Model
{
    use BelongsToInstitution;

    public const UPDATED_AT = null;

    /**
     * @return BelongsTo<File, $this>
     */
    public function file(): BelongsTo
    {
        return $this->belongsTo(File::class);
    }

    /**
     * @return MorphTo<Model, $this>
     */
    public function attachable(): MorphTo
    {
        return $this->morphTo();
    }
}
