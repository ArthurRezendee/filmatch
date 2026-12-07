<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Participant extends Model
{
    /** Sem sinal de vida por esse tempo = inativo (o app consulta a sala a cada 3s). */
    public const ACTIVE_WINDOW_SECONDS = 15;

    protected $fillable = ['name', 'token', 'is_host', 'last_seen_at', 'current_batch'];

    protected $hidden = ['token'];

    protected $casts = [
        'is_host' => 'boolean',
        'last_seen_at' => 'datetime',
        'current_batch' => 'integer',
    ];

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function swipes(): HasMany
    {
        return $this->hasMany(Swipe::class);
    }

    public function scopeActive(Builder $query): void
    {
        $query->where('last_seen_at', '>=', now()->subSeconds(self::ACTIVE_WINDOW_SECONDS));
    }

    public function isActive(): bool
    {
        return $this->last_seen_at?->gte(now()->subSeconds(self::ACTIVE_WINDOW_SECONDS)) ?? false;
    }

    public function touchPresence(): void
    {
        $this->forceFill(['last_seen_at' => now()])->saveQuietly();
    }

    public function leave(): void
    {
        $this->forceFill(['last_seen_at' => null])->saveQuietly();
    }
}
