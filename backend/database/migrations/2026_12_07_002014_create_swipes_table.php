<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('swipes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('room_id')->constrained()->cascadeOnDelete();
            $table->foreignId('participant_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('movie_id');
            $table->boolean('liked');
            $table->timestamps();

            $table->unique(['participant_id', 'movie_id']);
            $table->index(['room_id', 'movie_id', 'liked']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('swipes');
    }
};
