<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Course materials (reading, slides, links) get a draft state and an author.
 * No published_at means only the teaching staff see the material.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('materials', function (Blueprint $table) {
            $table->timestampTz('published_at')->nullable();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->index(['course_id', 'module_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::table('materials', function (Blueprint $table) {
            $table->dropIndex(['course_id', 'module_id', 'position']);
            $table->dropConstrainedForeignId('author_id');
            $table->dropColumn('published_at');
        });
    }
};
