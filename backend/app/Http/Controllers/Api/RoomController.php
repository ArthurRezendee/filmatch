<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Participant;
use App\Models\Room;
use App\Services\MatchChecker;
use App\Services\Tmdb;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class RoomController extends Controller
{
    /** Tamanho de cada lote de filmes embaralhado por pessoa. */
    private const BATCH_SIZE = 50;

    public function __construct(private Tmdb $tmdb, private MatchChecker $matches) {}

    /** Streamings disponíveis para filtrar na criação da sala. */
    public function providers(): JsonResponse
    {
        return response()->json($this->tmdb->providers());
    }

    /** Cria uma sala; quem cria já entra como host. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:40',
            'providers' => 'nullable|array',
            'providers.*' => ['integer', Rule::in(config('services.tmdb.providers'))],
        ]);

        $room = Room::create([
            'code' => Room::generateCode(),
            'providers' => array_values(array_unique($data['providers'] ?? [])) ?: null,
            'region' => config('services.tmdb.region'),
        ]);
        $participant = $room->addParticipant($data['name'], isHost: true);

        return response()->json($this->session($room, $participant), 201);
    }

    /** Entra numa sala existente pelo código. */
    public function join(Request $request, Room $room): JsonResponse
    {
        $data = $request->validate(['name' => 'required|string|max:40']);

        abort_unless($room->isOpen(), 409, 'Esta sala já foi encerrada.');

        $participant = $room->addParticipant($data['name']);

        return response()->json($this->session($room, $participant), 201);
    }

    /**
     * Estado da sala. O app chama a cada 3s: com o token, isso também
     * mantém a pessoa ativa. Aproveita para checar match (alguém pode ter saído).
     */
    public function show(Request $request, Room $room): JsonResponse
    {
        $this->participant($request, $room, required: false)?->touchPresence();

        return response()->json($this->roomPayload($this->matches->check($room)));
    }

    /** Saiu da tela da sala: fica inativo até voltar. */
    public function leave(Request $request, Room $room): Response
    {
        $this->participant($request, $room)->leave();

        return response()->noContent();
    }

    /**
     * Filmes que a pessoa ainda não votou no lote atual, embaralhados só para ela.
     * Quando ela termina o lote, passa automaticamente para o próximo (mais 50).
     */
    public function movies(Request $request, Room $room): JsonResponse
    {
        $participant = $this->participant($request, $room);
        $participant->touchPresence();

        $swiped = $participant->swipes()->pluck('movie_id')->flip();
        $batch = $participant->current_batch;

        for ($tries = 0; $tries < 20; $tries++) {
            $result = $this->tmdb->batch($batch, self::BATCH_SIZE, $room->providers, $room->region);
            $remaining = array_values(array_filter($result['movies'], fn ($m) => ! $swiped->has($m['id'])));

            if ($remaining || ! $result['has_more']) {
                break;
            }
            $batch++;
        }

        if ($batch !== $participant->current_batch) {
            $participant->forceFill(['current_batch' => $batch])->saveQuietly();
        }

        // Ordem aleatória, mas estável por pessoa (recarregar não muda a ordem)
        usort($remaining, fn ($a, $b) => strcmp(
            md5("{$participant->id}:{$a['id']}"),
            md5("{$participant->id}:{$b['id']}"),
        ));

        return response()->json([
            'batch' => $batch,
            'results' => $remaining,
            'exhausted' => ! $remaining && ! $result['has_more'],
        ]);
    }

    /** Registra um like/dislike e verifica se deu match. */
    public function swipe(Request $request, Room $room): JsonResponse
    {
        $participant = $this->participant($request, $room);

        $data = $request->validate([
            'movie_id' => 'required|integer|min:1',
            'liked' => 'required|boolean',
        ]);

        abort_unless($room->isOpen(), 409, 'Esta sala já foi encerrada.');

        $participant->touchPresence();
        $participant->swipes()->updateOrCreate(
            ['movie_id' => $data['movie_id']],
            ['room_id' => $room->id, 'liked' => $data['liked']],
        );

        if ($data['liked']) {
            $room = $this->matches->check($room);
        }

        return response()->json($this->roomPayload($room));
    }

    /** Desfaz o voto num filme: ele deixa de contar e volta pra fila da pessoa. */
    public function undoSwipe(Request $request, Room $room, int $movie): JsonResponse
    {
        $participant = $this->participant($request, $room);

        abort_unless($room->isOpen(), 409, 'Esta sala já foi encerrada.');

        $participant->touchPresence();
        $participant->swipes()->where('movie_id', $movie)->delete();

        return response()->json($this->roomPayload($room));
    }

    private function participant(Request $request, Room $room, bool $required = true): ?Participant
    {
        $token = (string) $request->header('X-Participant-Token');

        $participant = $token !== ''
            ? $room->participants()->where('token', $token)->first()
            : null;

        abort_if($required && ! $participant, 401, 'Participante inválido para esta sala.');

        return $participant;
    }

    private function session(Room $room, Participant $participant): array
    {
        return [
            'token' => $participant->token,
            'participant' => $participant->only(['id', 'name', 'is_host']),
            'room' => $this->roomPayload($room),
        ];
    }

    private function roomPayload(Room $room): array
    {
        $selected = $room->providers ?? [];

        return [
            'code' => $room->code,
            'status' => $room->status,
            'providers' => $selected
                ? array_values(array_filter($this->tmdb->providers($room->region), fn ($p) => in_array($p['id'], $selected)))
                : [],
            'participants' => $room->participants()->get()->map(fn (Participant $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'is_host' => $p->is_host,
                'active' => $p->isActive(),
            ]),
            'matched_movie' => $room->matched_movie,
            'matched_at' => $room->matched_at,
        ];
    }
}
