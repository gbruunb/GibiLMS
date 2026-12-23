<?php

namespace App\Modules\Institutions\Models;

use App\Models\User;
use Database\Factories\InstitutionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Not tenant scoped itself: it is the tenant.
 *
 * @property int $id
 * @property string $name
 * @property string $slug
 * @property list<string> $email_domains
 * @property string $locale
 * @property array<string, mixed> $settings
 * @property string $status
 */
#[Fillable(['name', 'slug', 'email_domains', 'locale', 'settings', 'status'])]
#[UseFactory(InstitutionFactory::class)]
class Institution extends Model
{
    /** @use HasFactory<InstitutionFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'email_domains' => 'array',
            'settings' => 'array',
        ];
    }

    /**
     * @return HasMany<InstitutionMember, $this>
     */
    public function members(): HasMany
    {
        return $this->hasMany(InstitutionMember::class);
    }

    /**
     * @return BelongsToMany<User, $this>
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'institution_members')
            ->withPivot(['role', 'status', 'student_code']);
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }
}
