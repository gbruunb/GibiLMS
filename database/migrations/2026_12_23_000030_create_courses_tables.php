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
        // Content lives on the course; learners and due dates live on sections (CLS-3).
        Schema::create('courses', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            $table->string('code', 50);
            $table->string('title');
            $table->foreignId('owner_id')->constrained('users')->restrictOnDelete();
            // e.g. count_missing_as_zero (GRD-7)
            $table->jsonb('settings')->default('{}');
            $table->timestampsTz();
        });

        Schema::create('sections', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'course_id', 'courses');
            TenantSchema::foreign($table, 'term_id', 'terms', nullable: true);
            $table->string('name');
            // Globally unique: /join/{code} is used before the institution is known.
            $table->string('join_code', 12)->unique();
            $table->boolean('join_code_enabled')->default(true);
            $table->timestampTz('archived_at')->nullable();
            $table->timestampsTz();
        });

        // role lives on the section, so one person can be a TA in one course and a student in another.
        Schema::create('enrollments', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'section_id', 'sections');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 20);
            $table->string('status', 20)->default('active');
            // Extra TA rights granted by the instructor: manage_content, release_grades, excuse.
            $table->jsonb('permissions')->default('[]');
            $table->timestampsTz();

            $table->unique(['section_id', 'user_id']);
            $table->index(['user_id', 'status']);
        });

        DB::statement("ALTER TABLE enrollments ADD CONSTRAINT enrollments_role_check CHECK (role IN ('instructor', 'ta', 'student'))");
        DB::statement("ALTER TABLE enrollments ADD CONSTRAINT enrollments_status_check CHECK (status IN ('active', 'removed'))");

        // Instructors, TAs and admins arrive only by invitation or appointment; join codes grant student only.
        Schema::create('invitations', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'section_id', 'sections', nullable: true);
            $table->string('email');
            // institution_admin, instructor, ta, student
            $table->string('role', 20);
            $table->char('token_hash', 64)->unique();
            $table->foreignId('invited_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('expires_at');
            $table->timestampTz('accepted_at')->nullable();
            $table->foreignId('accepted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();

            $table->index(['institution_id', 'email']);
        });

        DB::statement("ALTER TABLE invitations ADD CONSTRAINT invitations_role_check CHECK (
            (role = 'institution_admin' AND section_id IS NULL) OR
            (role IN ('instructor', 'ta', 'student') AND section_id IS NOT NULL)
        )");

        Schema::create('modules', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'course_id', 'courses');
            $table->string('title');
            $table->unsignedInteger('position')->default(0);
            $table->timestampsTz();
        });

        Schema::create('materials', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'course_id', 'courses');
            TenantSchema::foreign($table, 'module_id', 'modules', nullable: true);
            $table->string('title');
            $table->text('body')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->timestampsTz();
        });

        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'section_id', 'sections');
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            // announcement or discussion (ANN-1)
            $table->string('kind', 20)->default('announcement');
            $table->text('body');
            $table->timestampTz('pinned_at')->nullable();
            $table->timestampsTz();

            $table->index(['section_id', 'kind', 'pinned_at']);
        });

        DB::statement("ALTER TABLE announcements ADD CONSTRAINT announcements_kind_check CHECK (kind IN ('announcement', 'discussion'))");

        Schema::create('comments', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            $table->morphs('commentable');
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('visibility', 10);
            $table->text('body');
            $table->timestampsTz();
        });

        DB::statement("ALTER TABLE comments ADD CONSTRAINT comments_visibility_check CHECK (visibility IN ('public', 'private'))");
    }

    public function down(): void
    {
        foreach (['comments', 'announcements', 'materials', 'modules', 'invitations', 'enrollments', 'sections', 'courses'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
