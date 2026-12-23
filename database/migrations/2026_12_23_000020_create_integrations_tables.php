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
        Schema::create('google_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('google_sub')->unique();
            $table->string('email');
            // Encrypted with the `encrypted` cast; null until Drive access is granted.
            $table->text('refresh_token')->nullable();
            $table->jsonb('scopes')->default('[]');
            $table->timestampTz('drive_connected_at')->nullable();
            $table->timestampTz('revoked_at')->nullable();
            $table->timestampsTz();
        });

        Schema::create('files', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            $table->foreignId('uploader_id')->nullable()->constrained('users')->nullOnDelete();
            // Always institutions/{institution_id}/...
            $table->string('storage_key')->unique();
            $table->string('original_name');
            $table->string('mime', 150);
            $table->unsignedBigInteger('size');
            $table->char('sha256', 64)->nullable();
            $table->string('status', 20)->default('pending');
            $table->string('upload_id')->nullable();
            $table->string('drive_file_id')->nullable();
            $table->string('drive_revision_id')->nullable();
            $table->timestampsTz();
        });

        DB::statement("ALTER TABLE files ADD CONSTRAINT files_status_check CHECK (status IN ('pending', 'ready', 'failed'))");
        DB::statement('ALTER TABLE files ADD CONSTRAINT files_size_check CHECK (size >= 0 AND size <= 104857600)');

        Schema::table('institutions', function (Blueprint $table) {
            $table->foreign(['id', 'logo_file_id'])
                ->references(['institution_id', 'id'])
                ->on('files')
                ->noActionOnDelete();
        });

        Schema::create('attachments', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            $table->string('kind', 10);
            TenantSchema::foreign($table, 'file_id', 'files', nullable: true);
            $table->text('url')->nullable();
            $table->string('title')->nullable();
            $table->morphs('attachable');
            $table->unsignedInteger('position')->default(0);
            $table->timestampTz('created_at')->useCurrent();
        });

        DB::statement("ALTER TABLE attachments ADD CONSTRAINT attachments_kind_check CHECK (
            (kind = 'file' AND file_id IS NOT NULL) OR
            (kind = 'drive' AND file_id IS NOT NULL) OR
            (kind = 'link' AND url IS NOT NULL)
        )");
    }

    public function down(): void
    {
        Schema::dropIfExists('attachments');
        Schema::table('institutions', function (Blueprint $table) {
            $table->dropForeign(['id', 'logo_file_id']);
        });
        Schema::dropIfExists('files');
        Schema::dropIfExists('google_accounts');
    }
};
