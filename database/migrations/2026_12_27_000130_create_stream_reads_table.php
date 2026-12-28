<?php

use App\Support\Database\TenantSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Who has seen which post and read its replies up to when, for the unread
 * counts on the Announcements and Discussion tabs.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stream_reads', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'announcement_id', 'announcements');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestampTz('seen_at')->nullable();
            $table->timestampTz('replies_read_at')->nullable();
            $table->timestampsTz();

            $table->unique(['announcement_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stream_reads');
    }
};
