<?php

namespace App\Modules\Institutions\Models;

use App\Models\User;
use App\Modules\Institutions\Enums\InstitutionRole;
use App\Support\Tenancy\BelongsToInstitution;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $institution_id
 * @property int $user_id
 * @property InstitutionRole $role
 * @property string|null $student_code
 * @property string $status
 */
#[Fillable(['institution_id', 'user_id', 'role', 'student_code', 'status'])]
class InstitutionMember extends Model
{
    use BelongsToInstitution;

    protected function casts(): array
    {
        return ['role' => InstitutionRole::class];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
