<?php

namespace App\Support\Tenancy;

use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * The only way module code builds raw queries on institution tables, so the
 * institution filter is never forgotten (docs/backend-design.md section 4).
 */
final class TenantDB
{
    public static function table(string $table, ?string $as = null): Builder
    {
        $id = Tenancy::id() ?? throw MissingInstitutionContext::forModel($table);
        $alias = $as ?? $table;

        return DB::table($as === null ? $table : "{$table} as {$as}")
            ->where("{$alias}.institution_id", $id);
    }

    /**
     * Across institutions, limited to the ones the user is an active member of.
     */
    public static function forMemberships(User $user, string $table, ?string $as = null): Builder
    {
        $alias = $as ?? $table;

        return DB::table($as === null ? $table : "{$table} as {$as}")
            ->whereIn("{$alias}.institution_id", self::membershipIds($user));
    }

    /**
     * @return list<int>
     */
    public static function membershipIds(User $user): array
    {
        /** @var list<int> */
        return DB::table('institution_members')
            ->join('institutions', 'institutions.id', '=', 'institution_members.institution_id')
            ->where('institution_members.user_id', $user->id)
            ->where('institution_members.status', 'active')
            ->where('institutions.status', 'active')
            ->pluck('institution_members.institution_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }
}
