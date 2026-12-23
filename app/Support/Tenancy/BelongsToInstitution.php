<?php

namespace App\Support\Tenancy;

use App\Modules\Institutions\Models\Institution;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * For models whose table has institution_id. Filters every query to the
 * current institution and fills institution_id on create (fail closed).
 *
 * @mixin Model
 */
trait BelongsToInstitution
{
    public static function bootBelongsToInstitution(): void
    {
        static::addGlobalScope(new InstitutionScope);

        static::creating(function (Model $model): void {
            $current = Tenancy::id();
            $given = $model->getAttribute('institution_id');

            if ($given === null) {
                $model->setAttribute('institution_id', $current ?? throw MissingInstitutionContext::forModel($model::class));

                return;
            }

            if ($current !== null && (int) $given !== $current && ! Tenancy::current()->isBypassed()) {
                throw MissingInstitutionContext::mismatch($model::class, $current, (int) $given);
            }
        });
    }

    /**
     * @return BelongsTo<Institution, $this>
     */
    public function institution(): BelongsTo
    {
        return $this->belongsTo(Institution::class);
    }

    /**
     * Keep the UTC offset when writing timestamptz columns. The default
     * 'Y-m-d H:i:s' drops it, so "23:59+07:00" would be stored as 23:59 UTC.
     */
    public function getDateFormat(): string
    {
        return 'Y-m-d H:i:sP';
    }
}
