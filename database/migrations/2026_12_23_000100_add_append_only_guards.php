<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Table => column that a user deletion may set to NULL (or null when none).
     *
     * @var array<string, string|null>
     */
    private const TABLES = [
        'submission_versions' => null,
        'submission_events' => 'actor_id',
        'grade_revisions' => 'actor_id',
        'audit_logs' => 'actor_id',
    ];

    /**
     * These tables only ever grow. Two exceptions:
     * - `SET LOCAL app.allow_purge = 'on'` inside a transaction, used only by
     *   the institution export-and-delete flow (TEN-7);
     * - the FK clearing the actor column when a user account is deleted (PDPA).
     */
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE FUNCTION forbid_append_only_mutation() RETURNS trigger AS $$
            DECLARE
                actor_column text := TG_ARGV[0];
            BEGIN
                IF current_setting('app.allow_purge', true) = 'on' THEN
                    RETURN COALESCE(NEW, OLD);
                END IF;

                IF TG_OP = 'UPDATE'
                    AND actor_column IS NOT NULL
                    AND to_jsonb(NEW) ->> actor_column IS NULL
                    AND (to_jsonb(NEW) - actor_column) = (to_jsonb(OLD) - actor_column)
                THEN
                    RETURN NEW;
                END IF;

                RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP
                    USING ERRCODE = 'restrict_violation';
            END;
            $$ LANGUAGE plpgsql;
        SQL);

        foreach (self::TABLES as $table => $actorColumn) {
            $argument = $actorColumn === null ? '' : "'{$actorColumn}'";

            DB::unprepared("
                CREATE TRIGGER {$table}_append_only
                BEFORE UPDATE OR DELETE ON {$table}
                FOR EACH ROW EXECUTE FUNCTION forbid_append_only_mutation({$argument});
            ");
        }
    }

    public function down(): void
    {
        foreach (array_keys(self::TABLES) as $table) {
            DB::unprepared("DROP TRIGGER IF EXISTS {$table}_append_only ON {$table}");
        }

        DB::unprepared('DROP FUNCTION IF EXISTS forbid_append_only_mutation()');
    }
};
