<?php

use App\Support\Database\TenantSchema;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Who has been reminded of which due date (NTF-2). The bell cannot answer
 * that: someone who turned it off has no row there. Moving the due date
 * makes a new reminder.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('due_reminders', function (Blueprint $table) {
            $table->id();
            TenantSchema::institution($table);
            TenantSchema::foreign($table, 'assignment_section_id', 'assignment_sections');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestampTz('due_at');
            $table->timestampTz('created_at');

            $table->unique(['assignment_section_id', 'user_id', 'due_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('due_reminders');
    }
};
