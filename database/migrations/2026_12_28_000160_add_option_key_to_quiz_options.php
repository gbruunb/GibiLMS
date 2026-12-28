<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A stable id for the same choice across versions of a question, so a regrade
 * can read answers given on an older version (QUIZ-10).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('quiz_options', function (Blueprint $table) {
            $table->uuid('option_key')->nullable();
        });

        // Versions saved before this: the same label (true/false: the same
        // place) within one question is the same choice.
        DB::statement(<<<'SQL'
            UPDATE quiz_options o SET option_key = k.key
            FROM (
                SELECT o.id, md5(concat_ws(':', q.question_key,
                    CASE WHEN q.type = 'true_false' THEN o.position::text ELSE o.label END,
                    row_number() OVER (PARTITION BY o.question_id, o.label ORDER BY o.position, o.id)
                ))::uuid AS key
                FROM quiz_options o JOIN quiz_questions q ON q.id = o.question_id
            ) k
            WHERE k.id = o.id
        SQL);

        Schema::table('quiz_options', function (Blueprint $table) {
            $table->uuid('option_key')->nullable(false)->change();
            $table->unique(['question_id', 'option_key']);
        });
    }

    public function down(): void
    {
        Schema::table('quiz_options', function (Blueprint $table) {
            $table->dropUnique(['question_id', 'option_key']);
            $table->dropColumn('option_key');
        });
    }
};
