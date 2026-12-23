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
        Schema::table('files', function (Blueprint $table) {
            // Whose Google token can read the Drive file. With the drive.file scope only
            // the person who picked it, or whose account created it, can (spec Google section).
            $table->foreignId('drive_access_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('drive_modified_at')->nullable();
            $table->string('snapshot_error')->nullable();
        });

        Schema::table('attachments', function (Blueprint $table) {
            // Drive templates on an assignment: view only, or a personal copy per student.
            $table->string('drive_mode', 10)->nullable();
        });

        DB::statement("ALTER TABLE attachments ADD CONSTRAINT attachments_drive_mode_check CHECK (drive_mode IS NULL OR (kind = 'drive' AND drive_mode IN ('view', 'copy')))");

        // One Docs copy per student per template, made with the instructor's account
        // and shared to the student. Ownership is never transferred (P4).
        Schema::create('drive_copies', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_section_id', 'assignment_sections');
            TenantSchema::foreign($table, 'template_file_id', 'files');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('drive_file_id')->nullable();
            $table->string('status', 10)->default('pending');
            $table->string('error')->nullable();
            $table->timestampsTz();

            $table->unique(['assignment_section_id', 'template_file_id', 'user_id']);
        });

        DB::statement("ALTER TABLE drive_copies ADD CONSTRAINT drive_copies_status_check CHECK (status IN ('pending', 'ready', 'failed'))");
    }

    public function down(): void
    {
        Schema::dropIfExists('drive_copies');
        DB::statement('ALTER TABLE attachments DROP CONSTRAINT IF EXISTS attachments_drive_mode_check');
        Schema::table('attachments', fn (Blueprint $table) => $table->dropColumn('drive_mode'));
        Schema::table('files', function (Blueprint $table) {
            $table->dropConstrainedForeignId('drive_access_user_id');
            $table->dropColumn(['drive_modified_at', 'snapshot_error']);
        });
    }
};
