<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Trigram indexes for SRCH-1. They serve ILIKE '%term%' and similarity()
     * queries, which work for Thai text without word splitting.
     *
     * @var array<string, string>
     */
    private const INDEXES = [
        'courses_title_trgm' => 'courses (title)',
        'assignments_title_trgm' => 'assignments (title)',
        'materials_title_trgm' => 'materials (title)',
        'announcements_body_trgm' => 'announcements (body)',
        'files_original_name_trgm' => 'files (original_name)',
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $name => $target) {
            [$table, $column] = explode(' ', $target);
            DB::statement("CREATE INDEX {$name} ON {$table} USING gin ({$column} gin_trgm_ops)");
        }
    }

    public function down(): void
    {
        foreach (array_keys(self::INDEXES) as $name) {
            DB::statement("DROP INDEX IF EXISTS {$name}");
        }
    }
};
