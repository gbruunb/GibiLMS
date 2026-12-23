<?php

use App\Support\Database\TenantSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const STATES = "'not_submitted', 'submitted', 'graded', 'returned', 'excused'";

    public function up(): void
    {
        // state changes only through SubmissionStateMachine (docs/backend-design.md section 7).
        Schema::create('submissions', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_section_id', 'assignment_sections');
            $table->foreignId('user_id')->constrained()->restrictOnDelete();
            $table->string('state', 20)->default('not_submitted');
            // State to return to when an excuse is lifted.
            $table->string('excused_from_state', 20)->nullable();
            // FK added after submission_versions exists.
            $table->unsignedBigInteger('current_version_id')->nullable();
            $table->timestampTz('due_override_at')->nullable();
            $table->timestampsTz();

            $table->unique(['assignment_section_id', 'user_id']);
            $table->index(['user_id', 'state']);
        });

        DB::statement('ALTER TABLE submissions ADD CONSTRAINT submissions_state_check CHECK (state IN ('.self::STATES.'))');
        // IS NOT NULL is required: NULL IN (...) is NULL, and CHECK lets NULL through.
        DB::statement("ALTER TABLE submissions ADD CONSTRAINT submissions_excused_from_check CHECK (
            (state = 'excused' AND excused_from_state IS NOT NULL AND excused_from_state IN ('not_submitted', 'submitted', 'graded', 'returned')) OR
            (state <> 'excused' AND excused_from_state IS NULL)
        )");

        Schema::create('submission_versions', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'submission_id', 'submissions');
            $table->unsignedInteger('number');
            // Server time when the student pressed submit (SUB-6).
            $table->timestampTz('submitted_at');
            $table->text('text_body')->nullable();
            $table->string('receipt_code', 40)->unique();
            $table->timestampTz('created_at')->useCurrent();

            $table->unique(['submission_id', 'number']);
        });

        Schema::table('submissions', function (Blueprint $table) {
            $table->foreign(['institution_id', 'current_version_id'])
                ->references(['institution_id', 'id'])
                ->on('submission_versions')
                ->noActionOnDelete();
        });

        Schema::create('submission_events', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'submission_id', 'submissions');
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('transition', 30);
            $table->string('from_state', 20);
            $table->string('to_state', 20);
            $table->text('reason')->nullable();
            $table->jsonb('meta')->default('{}');
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['submission_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::table('submissions', function (Blueprint $table) {
            $table->dropForeign(['institution_id', 'current_version_id']);
        });
        Schema::dropIfExists('submission_events');
        Schema::dropIfExists('submission_versions');
        Schema::dropIfExists('submissions');
    }
};
