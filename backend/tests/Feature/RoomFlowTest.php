<?php

namespace Tests\Feature;

use App\Models\Participant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RoomFlowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::fake(function (Request $request) {
            $url = $request->url();

            if (str_contains($url, '/discover/movie')) {
                // 10 páginas de 20 filmes; IDs = página*100 + posição (101..120, 201..220, ...)
                $page = (int) $request['page'];

                return Http::response([
                    'page' => $page,
                    'total_pages' => 10,
                    'total_results' => 200,
                    'results' => collect(range(1, 20))->map(fn ($i) => [
                        'id' => $page * 100 + $i, 'title' => "Filme $page-$i", 'overview' => '',
                        'poster_path' => '/p.jpg', 'release_date' => '2026-01-01', 'vote_average' => 7,
                    ])->all(),
                ]);
            }

            if (str_contains($url, '/watch/providers/movie')) {
                return Http::response(['results' => [
                    ['provider_id' => 8, 'provider_name' => 'Netflix', 'logo_path' => '/n.jpg'],
                    ['provider_id' => 337, 'provider_name' => 'Disney Plus', 'logo_path' => '/d.jpg'],
                ]]);
            }

            if (preg_match('#/movie/(\d+)#', $url, $m)) {
                return Http::response([
                    'id' => (int) $m[1], 'title' => 'Clube da Luta', 'overview' => '...',
                    'poster_path' => '/x.jpg', 'release_date' => '1999-10-15', 'vote_average' => 8.4,
                ]);
            }
        });
    }

    private function createRoom(string $name = 'Ana', array $extra = []): array
    {
        return $this->postJson('/api/rooms', ['name' => $name] + $extra)->assertCreated()->json();
    }

    private function join(string $code, string $name): array
    {
        return $this->postJson("/api/rooms/$code/join", ['name' => $name])->assertCreated()->json();
    }

    private function like(string $code, array $who, int $movieId, bool $liked = true)
    {
        return $this->postJson("/api/rooms/$code/swipes", ['movie_id' => $movieId, 'liked' => $liked], ['X-Participant-Token' => $who['token']]);
    }

    public function test_majority_like_creates_match_and_closes_room(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $this->assertSame('open', $ana['room']['status']);

        $bia = $this->join($code, 'Bia');
        $this->join($code, 'Caio');

        $this->like($code, $ana, 550)->assertJsonPath('status', 'open'); // 1 de 3
        $this->like($code, $bia, 550)                                    // 2 de 3: maioria
            ->assertJsonPath('status', 'matched')
            ->assertJsonPath('matched_movie.title', 'Clube da Luta');

        $this->postJson("/api/rooms/$code/join", ['name' => 'Davi'])->assertStatus(409);
    }

    public function test_alone_in_room_never_matches(): void
    {
        $ana = $this->createRoom();

        $this->like($ana['room']['code'], $ana, 550)->assertJsonPath('status', 'open');
    }

    public function test_swipe_requires_valid_token(): void
    {
        $ana = $this->createRoom();

        $this->like($ana['room']['code'], ['token' => 'nope'], 1)->assertUnauthorized();
    }

    public function test_participant_who_leaves_stops_counting_until_back(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $bia = $this->join($code, 'Bia');
        $caio = $this->join($code, 'Caio');
        $davi = $this->join($code, 'Davi');

        // 4 ativos, 2 likes: não é maioria
        $this->like($code, $ana, 550);
        $this->like($code, $bia, 550)->assertJsonPath('status', 'open');

        // Davi volta pro início: inativo
        $this->postJson("/api/rooms/$code/leave", [], ['X-Participant-Token' => $davi['token']])->assertNoContent();
        $room = $this->getJson("/api/rooms/$code")->assertOk();
        $this->assertFalse(collect($room['participants'])->firstWhere('name', 'Davi')['active']);

        // Agora são 3 ativos e os mesmos 2 likes já são maioria: a próxima consulta fecha a sala
        $room->assertJsonPath('status', 'matched');
    }

    public function test_likes_from_inactive_participants_do_not_count(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $bia = $this->join($code, 'Bia');
        $caio = $this->join($code, 'Caio');

        $this->like($code, $caio, 550);
        $this->postJson("/api/rooms/$code/leave", [], ['X-Participant-Token' => $caio['token']]);

        // Ana e Bia ativas; só o like (inativo) do Caio no 550: nada de match
        $this->getJson("/api/rooms/$code")->assertJsonPath('status', 'open');

        // Caio volta (consulta a sala com o token) e Ana curte: 2 de 3
        $this->getJson("/api/rooms/$code", ['X-Participant-Token' => $caio['token']]);
        $this->like($code, $ana, 550)->assertJsonPath('status', 'matched');
    }

    public function test_presence_expires_without_heartbeat(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $this->join($code, 'Bia');

        $this->travel(Participant::ACTIVE_WINDOW_SECONDS + 1)->seconds();

        $this->getJson("/api/rooms/$code", ['X-Participant-Token' => $ana['token']])
            ->assertJsonPath('participants.0.active', true)   // Ana deu sinal agora
            ->assertJsonPath('participants.1.active', false); // Bia sumiu
    }

    public function test_movies_come_in_shuffled_batches_of_50_per_person(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $bia = $this->join($code, 'Bia');

        $anaBatch = $this->getJson("/api/rooms/$code/movies", ['X-Participant-Token' => $ana['token']])
            ->assertOk()->assertJsonPath('batch', 1)->json('results');
        $biaBatch = $this->getJson("/api/rooms/$code/movies", ['X-Participant-Token' => $bia['token']])->json('results');

        $ids = fn ($list) => collect($list)->pluck('id');
        $expected = collect(range(1, 3))->flatMap(fn ($p) => range($p * 100 + 1, $p * 100 + 20))->take(50)->sort()->values();

        // Os mesmos 50 filmes (os 50 mais populares) para as duas…
        $this->assertCount(50, $anaBatch);
        $this->assertEquals($expected, $ids($anaBatch)->sort()->values());
        $this->assertEquals($expected, $ids($biaBatch)->sort()->values());
        // …mas em ordens diferentes, e estáveis ao recarregar
        $this->assertNotEquals($ids($anaBatch), $ids($biaBatch));
        $this->assertEquals($ids($anaBatch), $ids($this->getJson("/api/rooms/$code/movies", ['X-Participant-Token' => $ana['token']])->json('results')));
    }

    public function test_swiped_movies_are_skipped_and_next_batch_starts_when_done(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $headers = ['X-Participant-Token' => $ana['token']];

        $batch = $this->getJson("/api/rooms/$code/movies", $headers)->json('results');
        foreach (array_slice($batch, 0, 10) as $m) {
            $this->like($code, $ana, $m['id'], false);
        }

        // Retoma de onde parou: faltam 40 do lote 1
        $this->getJson("/api/rooms/$code/movies", $headers)->assertJsonPath('batch', 1)->assertJsonCount(40, 'results');

        foreach (array_slice($batch, 10) as $m) {
            $this->like($code, $ana, $m['id'], false);
        }

        // Terminou o lote 1: vem o lote 2 (itens 51..100 = 311..320, 401..420, 501..520)
        $next = $this->getJson("/api/rooms/$code/movies", $headers)->assertJsonPath('batch', 2)->json('results');
        $this->assertCount(50, $next);
        $this->assertSame(311, collect($next)->min('id'));
    }

    public function test_room_can_be_filtered_by_streaming(): void
    {
        $this->getJson('/api/providers')->assertOk()->assertJsonPath('0.name', 'Netflix');

        $ana = $this->createRoom('Ana', ['providers' => [8, 337]]);
        $this->assertSame(['Netflix', 'Disney Plus'], collect($ana['room']['providers'])->pluck('name')->all());

        $this->getJson("/api/rooms/{$ana['room']['code']}/movies", ['X-Participant-Token' => $ana['token']])->assertOk();

        Http::assertSent(fn (Request $r) => str_contains($r->url(), '/discover/movie')
            && $r['with_watch_providers'] === '8|337'
            && $r['watch_region'] === 'BR'
            && $r['with_watch_monetization_types'] === 'flatrate');
    }

    public function test_unknown_streaming_is_rejected(): void
    {
        $this->postJson('/api/rooms', ['name' => 'Ana', 'providers' => [999999]])->assertUnprocessable();
    }

    public function test_undo_removes_vote_and_movie_comes_back(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $bia = $this->join($code, 'Bia');
        $caio = $this->join($code, 'Caio');
        $headers = ['X-Participant-Token' => $ana['token']];

        $first = $this->getJson("/api/rooms/$code/movies", $headers)->json('results.0.id');
        $this->like($code, $ana, $first);
        $this->getJson("/api/rooms/$code/movies", $headers)->assertJsonCount(49, 'results');

        // Desfaz: o filme volta pra fila…
        $this->deleteJson("/api/rooms/$code/swipes/$first", [], $headers)->assertOk();
        $this->getJson("/api/rooms/$code/movies", $headers)->assertJsonCount(50, 'results');

        // …e o like não conta mais: Bia curtindo sozinha não fecha a sala (1 de 3)
        $this->like($code, $bia, $first)->assertJsonPath('status', 'open');
    }

    public function test_cannot_undo_after_match(): void
    {
        $ana = $this->createRoom();
        $code = $ana['room']['code'];
        $bia = $this->join($code, 'Bia');

        $this->like($code, $ana, 550);
        $this->like($code, $bia, 550)->assertJsonPath('status', 'matched');

        $this->deleteJson("/api/rooms/$code/swipes/550", [], ['X-Participant-Token' => $ana['token']])->assertStatus(409);
    }
}
