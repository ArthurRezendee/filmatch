<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class Room extends Model
{
    protected $fillable = ['code', 'status', 'providers', 'region', 'matched_movie_id', 'matched_movie', 'matched_at'];

    protected $attributes = ['status' => 'open', 'region' => 'BR'];

    protected $casts = [
        'providers' => 'array',
        'matched_movie' => 'array',
        'matched_at' => 'datetime',
    ];

    public function getRouteKeyName(): string
    {
        return 'code';
    }

    public static function generateCode(): string
    {
        // Sem caracteres ambíguos (0/O, 1/I)
        do {
            $code = collect(range(1, 6))
                ->map(fn () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[random_int(0, 31)])
                ->implode('');
        } while (static::where('code', $code)->exists());

        return $code;
    }

    public function isOpen(): bool
    {
        return $this->status === 'open';
    }

    public function participants(): HasMany
    {
        return $this->hasMany(Participant::class);
    }

    public function activeParticipants(): HasMany
    {
        return $this->participants()->active();
    }

    public function swipes(): HasMany
    {
        return $this->hasMany(Swipe::class);
    }

    public function addParticipant(string $name, bool $isHost = false): Participant
    {
        return $this->participants()->create([
            'name' => $name,
            'token' => Str::random(48),
            'is_host' => $isHost,
            'last_seen_at' => now(),
        ]);
    }
}
