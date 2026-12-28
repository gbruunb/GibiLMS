<?php

namespace App\Modules\Courses\Models;

use App\Support\Tenancy\BelongsToInstitution;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $institution_id
 * @property int|null $section_id
 * @property string $email
 * @property string|null $student_code From the roster file, applied on accept
 * @property string|null $name
 * @property string $role
 * @property string $token_hash
 * @property CarbonImmutable $expires_at
 * @property CarbonImmutable|null $accepted_at
 * @property-read Section|null $section
 */
#[Fillable(['section_id', 'email', 'student_code', 'name', 'role', 'token_hash', 'invited_by', 'expires_at', 'accepted_at', 'accepted_by'])]
#[Hidden(['token_hash'])]
class Invitation extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'accepted_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Section, $this>
     */
    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }

    public function isUsable(): bool
    {
        return $this->accepted_at === null && $this->expires_at->isFuture() && $this->institution?->status === 'active';
    }
}
