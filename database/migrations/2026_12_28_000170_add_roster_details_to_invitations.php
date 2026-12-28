<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What the roster file said about someone who has no account yet (CLS-2): the
 * student code is applied when they accept, the name is shown while waiting.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invitations', function (Blueprint $table) {
            $table->string('student_code', 50)->nullable();
            $table->string('name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('invitations', function (Blueprint $table) {
            $table->dropColumn(['student_code', 'name']);
        });
    }
};
