<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Swipe extends Model
{
    protected $fillable = ['room_id', 'participant_id', 'movie_id', 'liked'];

    protected $casts = ['liked' => 'boolean'];

    public function participant(): BelongsTo
    {
        return $this->belongsTo(Participant::class);
    }
}
