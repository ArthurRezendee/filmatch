<?php

namespace App\Services;

use App\Models\Room;
use Illuminate\Support\Facades\DB;

/**
 * Match = mais da metade dos participantes ATIVOS curtiu o mesmo filme.
 * Likes de quem está inativo não contam (voltam a contar quando a pessoa volta).
 */
class MatchChecker
{
    public function __construct(private Tmdb $tmdb) {}

    public function check(Room $room): Room
    {
        if (! $room->isOpen()) {
            return $room;
        }

        $activeIds = $room->activeParticipants()->pluck('id');
        $total = $activeIds->count();

        if ($total < 2) {
            return $room;
        }

        $winner = $room->swipes()
            ->where('liked', true)
            ->whereIn('participant_id', $activeIds)
            ->select('movie_id', DB::raw('count(*) as likes'), DB::raw('min(created_at) as first_like'))
            ->groupBy('movie_id')
            ->havingRaw('count(*) * 2 > ?', [$total])
            ->orderByDesc('likes')
            ->orderBy('first_like')
            ->first();

        if (! $winner) {
            return $room;
        }

        // Update condicional: se duas requisições chegarem juntas, só uma fecha a sala
        Room::whereKey($room->id)->where('status', 'open')->update([
            'status' => 'matched',
            'matched_movie_id' => $winner->movie_id,
            'matched_movie' => json_encode($this->tmdb->movie($winner->movie_id)),
            'matched_at' => now(),
        ]);

        return $room->fresh();
    }
}
