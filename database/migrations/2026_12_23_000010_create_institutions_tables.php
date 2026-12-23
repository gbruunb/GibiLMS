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
        Schema::create('institutions', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug', 50)->unique();
            // FK to files is added once the files table exists.
            $table->unsignedBigInteger('logo_file_id')->nullable();
            $table->jsonb('email_domains')->default('[]');
            $table->string('locale', 5)->default('th');
            $table->jsonb('settings')->default('{}');
            $table->string('status', 20)->default('active');
            $table->timestampsTz();
        });

        DB::statement("ALTER TABLE institutions ADD CONSTRAINT institutions_status_check CHECK (status IN ('active', 'suspended'))");

        Schema::create('institution_members', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role', 20)->default('member');
            $table->string('student_code', 50)->nullable();
            $table->string('status', 20)->default('active');
            $table->timestampsTz();

            $table->unique(['institution_id', 'user_id']);
        });

        DB::statement("ALTER TABLE institution_members ADD CONSTRAINT institution_members_role_check CHECK (role IN ('admin', 'member'))");
        DB::statement("ALTER TABLE institution_members ADD CONSTRAINT institution_members_status_check CHECK (status IN ('active', 'suspended'))");
        DB::statement('CREATE UNIQUE INDEX institution_members_student_code_unique ON institution_members (institution_id, student_code) WHERE student_code IS NOT NULL');

        Schema::create('terms', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            $table->string('name');
            $table->date('starts_on');
            $table->date('ends_on');
            $table->timestampsTz();
        });

        DB::statement('ALTER TABLE terms ADD CONSTRAINT terms_dates_check CHECK (ends_on >= starts_on)');
    }

    public function down(): void
    {
        Schema::dropIfExists('terms');
        Schema::dropIfExists('institution_members');
        Schema::dropIfExists('institutions');
    }
};
