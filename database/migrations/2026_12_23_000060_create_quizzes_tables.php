<?php

use App\Support\Database\TenantSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quiz_settings', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_id', 'assignments');
            $table->unsignedSmallInteger('time_limit_minutes')->nullable();
            $table->unsignedSmallInteger('max_attempts')->default(1);
            $table->boolean('shuffle_questions')->default(false);
            $table->boolean('shuffle_options')->default(false);
            // after_submit, after_close, manual (QUIZ-7)
            $table->string('reveal_mode', 20)->default('manual');
            $table->timestampTz('revealed_at')->nullable();
            $table->timestampsTz();

            $table->unique('assignment_id');
        });

        DB::statement("ALTER TABLE quiz_settings ADD CONSTRAINT quiz_settings_reveal_mode_check CHECK (reveal_mode IN ('after_submit', 'after_close', 'manual'))");

        // Editing after someone has started creates a new version (QUIZ-10).
        Schema::create('quiz_questions', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_id', 'assignments');
            // Stable id shared by every version of the same question.
            $table->uuid('question_key');
            $table->unsignedInteger('version')->default(1);
            $table->string('type', 20);
            $table->text('prompt');
            TenantSchema::foreign($table, 'image_file_id', 'files', nullable: true);
            $table->decimal('points', 7, 2);
            $table->unsignedInteger('position')->default(0);
            // Short-text answers; never sent to the browser before reveal (QUIZ-8).
            $table->jsonb('accepted_answers')->nullable();
            $table->timestampTz('superseded_at')->nullable();
            $table->timestampsTz();

            $table->unique(['question_key', 'version']);
            $table->index(['assignment_id', 'superseded_at', 'position']);
        });

        DB::statement("ALTER TABLE quiz_questions ADD CONSTRAINT quiz_questions_type_check CHECK (type IN ('single_choice', 'multiple_choice', 'true_false', 'short_text', 'essay'))");

        Schema::create('quiz_options', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'question_id', 'quiz_questions');
            $table->text('label');
            $table->boolean('is_correct')->default(false);
            $table->unsignedInteger('position')->default(0);
        });

        Schema::create('quiz_attempts', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'submission_id', 'submissions');
            $table->unsignedSmallInteger('number');
            $table->timestampTz('started_at');
            // Server-side deadline including per-student extra time (QUIZ-3, QUIZ-9).
            $table->timestampTz('expires_at')->nullable();
            $table->timestampTz('submitted_at')->nullable();
            $table->decimal('auto_points', 7, 2)->nullable();
            // Question order and option order shown to this student when shuffled.
            $table->jsonb('layout')->default('{}');
            $table->timestampsTz();

            $table->unique(['submission_id', 'number']);
            $table->index(['submitted_at', 'expires_at']);
        });

        // Only one attempt in progress per student.
        DB::statement('CREATE UNIQUE INDEX quiz_attempts_one_open ON quiz_attempts (submission_id) WHERE submitted_at IS NULL');

        Schema::create('quiz_answers', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'attempt_id', 'quiz_attempts');
            TenantSchema::foreign($table, 'question_id', 'quiz_questions');
            $table->jsonb('answer')->nullable();
            $table->decimal('points', 7, 2)->nullable();
            $table->boolean('needs_review')->default(false);
            $table->timestampTz('saved_at');

            $table->unique(['attempt_id', 'question_id']);
        });

        Schema::create('quiz_overrides', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_section_id', 'assignment_sections');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('extra_minutes')->default(0);
            $table->unsignedSmallInteger('extra_attempts')->default(0);
            $table->timestampsTz();

            $table->unique(['assignment_section_id', 'user_id']);
        });
    }

    public function down(): void
    {
        foreach (['quiz_overrides', 'quiz_answers', 'quiz_attempts', 'quiz_options', 'quiz_questions', 'quiz_settings'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
