<?php

namespace App\Support\Database;

use Illuminate\Database\Schema\Blueprint;

/**
 * Schema helpers for tables that belong to one institution.
 *
 * Every tenant table carries `institution_id` plus a unique (institution_id, id)
 * pair, and points at other tenant tables through that pair. Postgres then
 * refuses any row that links data across institutions.
 */
final class TenantSchema
{
    /**
     * Add `institution_id` and the (institution_id, id) key other tables reference.
     */
    public static function institution(Blueprint $table): void
    {
        $table->foreignId('institution_id')->constrained()->cascadeOnDelete();
        $table->unique(['institution_id', 'id']);
    }

    /**
     * Add a column that references another tenant table through (institution_id, id).
     *
     * Composite keys cannot use SET NULL without also clearing institution_id,
     * so nullable references use NO ACTION and the owning Action clears them.
     * NO ACTION (not RESTRICT) lets an institution-wide cascade delete finish first.
     */
    public static function foreign(
        Blueprint $table,
        string $column,
        string $on,
        bool $nullable = false,
        bool $cascade = true,
    ): void {
        $definition = $table->unsignedBigInteger($column);

        if ($nullable) {
            $definition->nullable();
        }

        $table->foreign(['institution_id', $column])
            ->references(['institution_id', 'id'])
            ->on($on)
            ->onDelete($cascade && ! $nullable ? 'cascade' : 'no action');

        $table->index(['institution_id', $column]);
    }
}
