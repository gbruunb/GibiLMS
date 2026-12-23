<?php

namespace App\Modules\Integrations\Models;

use App\Models\User;
use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $institution_id
 * @property int $assignment_section_id
 * @property int $template_file_id
 * @property int $user_id
 * @property string|null $drive_file_id
 * @property string $status
 * @property string|null $error
 * @property-read File $template
 * @property-read User $user
 */
#[Fillable(['assignment_section_id', 'template_file_id', 'user_id', 'drive_file_id', 'status', 'error'])]
class DriveCopy extends Model
{
    use BelongsToInstitution;

    /**
     * @return BelongsTo<File, $this>
     */
    public function template(): BelongsTo
    {
        return $this->belongsTo(File::class, 'template_file_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function url(): ?string
    {
        return $this->drive_file_id ? 'https://drive.google.com/open?id='.rawurlencode($this->drive_file_id) : null;
    }
}
