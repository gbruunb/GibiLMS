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
        Schema::create('rubrics', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_id', 'assignments');
            $table->string('title')->nullable();
            $table->timestampsTz();

            $table->unique('assignment_id');
        });

        Schema::create('rubric_criteria', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'rubric_id', 'rubrics');
            $table->string('title');
            $table->text('description')->nullable();
            $table->decimal('points', 7, 2);
            // [{label, points, description}]
            $table->jsonb('levels')->default('[]');
            $table->unsignedInteger('position')->default(0);
            $table->timestampsTz();
        });

        // Scores belong to the submitted version that was graded.
        Schema::create('rubric_scores', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'version_id', 'submission_versions');
            TenantSchema::foreign($table, 'criterion_id', 'rubric_criteria');
            $table->decimal('points', 7, 2);
            $table->text('comment')->nullable();
            $table->foreignId('grader_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();

            $table->unique(['version_id', 'criterion_id']);
        });

        // Students only ever see released_points (GRD-2).
        Schema::create('grades', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'submission_id', 'submissions');
            $table->decimal('draft_points', 7, 2)->nullable();
            $table->decimal('released_points', 7, 2)->nullable();
            $table->timestampTz('released_at')->nullable();
            $table->foreignId('grader_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();

            $table->unique('submission_id');
        });

        DB::statement('ALTER TABLE grades ADD CONSTRAINT grades_released_check CHECK ((released_points IS NULL) = (released_at IS NULL))');

        // Keeps earlier scores when a quiz is regraded or a grade changes (QUIZ-10).
        Schema::create('grade_revisions', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'grade_id', 'grades');
            $table->decimal('draft_points', 7, 2)->nullable();
            $table->decimal('released_points', 7, 2)->nullable();
            $table->string('reason', 50);
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('created_at')->useCurrent();
        });

        Schema::create('grade_scales', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'course_id', 'courses');
            $table->string('letter', 5);
            $table->decimal('min_percent', 5, 2);

            $table->unique(['course_id', 'letter']);
        });
    }

    public function down(): void
    {
        foreach (['grade_scales', 'grade_revisions', 'grades', 'rubric_scores', 'rubric_criteria', 'rubrics'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
