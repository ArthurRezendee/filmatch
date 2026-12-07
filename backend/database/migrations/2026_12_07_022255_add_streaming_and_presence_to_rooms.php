<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->json('providers')->nullable()->after('status'); // IDs de streaming do TMDB; null = todos
            $table->string('region', 2)->default('BR')->after('providers');
        });

        Schema::table('participants', function (Blueprint $table) {
            $table->timestamp('last_seen_at')->nullable()->after('is_host'); // presença na sala
            $table->unsignedInteger('current_batch')->default(1)->after('last_seen_at');
        });
    }

    public function down(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->dropColumn(['providers', 'region']);
        });

        Schema::table('participants', function (Blueprint $table) {
            $table->dropColumn(['last_seen_at', 'current_batch']);
        });
    }
};
