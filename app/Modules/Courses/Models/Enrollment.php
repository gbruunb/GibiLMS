<?php

namespace App\Modules\Courses\Models;

use App\Models\User;
use App\Modules\Courses\Enums\EnrollmentRole;
use App\Modules\Courses\Enums\TaPermission;
use App\Support\Tenancy\BelongsToInstitution;
use Database\Factories\EnrollmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $institution_id
 * @property int $section_id
 * @property int $user_id
 * @property EnrollmentRole $role
 * @property string $status
 * @property list<string> $permissions
 * @property-read User $user
 * @property-read Section $section
 */
#[Fillable(['section_id', 'user_id', 'role', 'status', 'permissions'])]
#[UseFactory(EnrollmentFactory::class)]
class Enrollment extends Model
{
    use BelongsToInstitution;

    /** @use HasFactory<EnrollmentFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return ['role' => EnrollmentRole::class, 'permissions' => 'array'];
    }

    public function grants(TaPermission $permission): bool
    {
        return match ($this->role) {
            EnrollmentRole::Instructor => true,
            EnrollmentRole::Ta => in_array($permission->value, $this->permissions, true),
            EnrollmentRole::Student => false,
        };
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Section, $this>
     */
    public function section(): BelongsTo
    {
        return $this->belongsTo(Section::class);
    }
}
