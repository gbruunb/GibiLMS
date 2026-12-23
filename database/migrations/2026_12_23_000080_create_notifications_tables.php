<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // In-app notifications (Laravel database channel).
        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->foreignId('institution_id')->nullable()->constrained()->cascadeOnDelete();
            $table->jsonb('data');
            $table->timestampTz('read_at')->nullable();
            $table->timestampsTz();

            $table->index(['notifiable_type', 'notifiable_id', 'read_at']);
        });

        // section_id null means the user's default for every section.
        Schema::create('notification_preferences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institution_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('section_id')->nullable();
            $table->string('channel', 10);
            $table->string('mode', 10);
            $table->timestampsTz();

            $table->foreign(['institution_id', 'section_id'])
                ->references(['institution_id', 'id'])
                ->on('sections')
                ->cascadeOnDelete();
        });

        DB::statement("ALTER TABLE notification_preferences ADD CONSTRAINT notification_preferences_channel_check CHECK (channel IN ('in_app', 'email', 'push'))");
        DB::statement("ALTER TABLE notification_preferences ADD CONSTRAINT notification_preferences_mode_check CHECK (mode IN ('instant', 'digest', 'off'))");
        DB::statement('ALTER TABLE notification_preferences ADD CONSTRAINT notification_preferences_section_check CHECK (section_id IS NULL OR institution_id IS NOT NULL)');
        DB::statement('CREATE UNIQUE INDEX notification_preferences_unique ON notification_preferences (user_id, COALESCE(section_id, 0), channel)');

        Schema::create('push_subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('endpoint');
            $table->jsonb('keys');
            $table->timestampsTz();
        });

        DB::statement('CREATE UNIQUE INDEX push_subscriptions_endpoint_unique ON push_subscriptions (md5(endpoint))');

        // Delivery tracking only: no email body or secret link is stored (spec email_messages).
        Schema::create('email_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('institution_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('template', 50);
            $table->string('message_id')->nullable()->unique();
            $table->string('status', 20)->default('queued');
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->string('last_error')->nullable();
            $table->timestampTz('expires_at')->nullable();
            $table->timestampsTz();

            $table->index(['status', 'updated_at']);
        });

        DB::statement("ALTER TABLE email_messages ADD CONSTRAINT email_messages_status_check CHECK (status IN ('queued', 'sent', 'delivered', 'bounced', 'failed', 'expired'))");
    }

    public function down(): void
    {
        foreach (['email_messages', 'push_subscriptions', 'notification_preferences', 'notifications'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
