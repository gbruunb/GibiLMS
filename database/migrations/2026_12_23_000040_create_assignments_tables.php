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
        Schema::create('grade_categories', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'course_id', 'courses');
            $table->string('name');
            // Weights of one course add up to 100; checked by ConfigureCategories.
            $table->decimal('weight', 5, 2);
            $table->unsignedSmallInteger('drop_lowest')->default(0);
            $table->unsignedInteger('position')->default(0);
            $table->timestampsTz();
        });

        DB::statement('ALTER TABLE grade_categories ADD CONSTRAINT grade_categories_weight_check CHECK (weight >= 0 AND weight <= 100)');

        // The assignment is shared content; publishing per section happens in assignment_sections (CNT-2).
        Schema::create('assignments', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'course_id', 'courses');
            TenantSchema::foreign($table, 'module_id', 'modules', nullable: true);
            TenantSchema::foreign($table, 'category_id', 'grade_categories', nullable: true);
            $table->string('type', 20);
            $table->string('title');
            $table->text('instructions')->nullable();
            $table->decimal('max_points', 7, 2)->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();
        });

        DB::statement("ALTER TABLE assignments ADD CONSTRAINT assignments_type_check CHECK (type IN ('assignment', 'quiz'))");

        Schema::create('assignment_sections', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_id', 'assignments');
            TenantSchema::foreign($table, 'section_id', 'sections');
            $table->timestampTz('publish_at')->nullable();
            $table->timestampTz('due_at')->nullable();
            $table->timestampTz('closes_at')->nullable();
            $table->string('status', 20)->default('draft');
            $table->timestampsTz();

            $table->unique(['assignment_id', 'section_id']);
            $table->index(['section_id', 'status', 'due_at']);
            $table->index(['status', 'publish_at']);
        });

        DB::statement("ALTER TABLE assignment_sections ADD CONSTRAINT assignment_sections_status_check CHECK (status IN ('draft', 'scheduled', 'published'))");
        DB::statement('ALTER TABLE assignment_sections ADD CONSTRAINT assignment_sections_dates_check CHECK (closes_at IS NULL OR due_at IS NULL OR closes_at >= due_at)');
    }

    public function down(): void
    {
        Schema::dropIfExists('assignment_sections');
        Schema::dropIfExists('assignments');
        Schema::dropIfExists('grade_categories');
    }
};
