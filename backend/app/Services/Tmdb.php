<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class Tmdb
{
    private const POSTER_BASE = 'https://image.tmdb.org/t/p/w500';

    private const LOGO_BASE = 'https://image.tmdb.org/t/p/w92';

    private const PAGE_SIZE = 20; // fixo no TMDB

    private const MAX_PAGES = 500; // limite do /discover

    private function client(): PendingRequest
    {
        $key = (string) config('services.tmdb.key');
        $client = Http::baseUrl('https://api.themoviedb.org/3')->acceptJson()->timeout(10);

        // Aceita tanto o "API Read Access Token" (v4, JWT) quanto a "API Key" (v3)
        return str_starts_with($key, 'eyJ')
            ? $client->withToken($key)
            : $client->withQueryParameters(['api_key' => $key]);
    }

    private function language(): string
    {
        return config('services.tmdb.language');
    }

    /** Streamings oferecidos na criação da sala, com nome e logo. */
    public function providers(?string $region = null): array
    {
        $region ??= config('services.tmdb.region');
        $curated = config('services.tmdb.providers');

        $all = Cache::remember("tmdb:providers:$region", now()->addDay(), fn () => collect(
            $this->client()->get('/watch/providers/movie', [
                'watch_region' => $region,
                'language' => $this->language(),
            ])->throw()->json('results')
        )->keyBy('provider_id')->all());

        return collect($curated)
            ->filter(fn ($id) => isset($all[$id]))
            ->map(fn ($id) => [
                'id' => $id,
                'name' => $all[$id]['provider_name'],
                'logo_url' => self::LOGO_BASE.$all[$id]['logo_path'],
            ])
            ->values()
            ->all();
    }

    /**
     * Lote N de filmes (N começa em 1), na ordem de popularidade do TMDB.
     * Lote 1 = itens 0..49, lote 2 = 50..99, e assim por diante.
     *
     * @param  int[]|null  $providers
     * @return array{movies: array, has_more: bool}
     */
    public function batch(int $batch, int $size, ?array $providers, string $region): array
    {
        $start = ($batch - 1) * $size;
        $end = $start + $size; // exclusivo

        $firstPage = intdiv($start, self::PAGE_SIZE) + 1;
        $lastPage = intdiv($end - 1, self::PAGE_SIZE) + 1;

        $items = [];
        $totalResults = 0;

        for ($page = $firstPage; $page <= min($lastPage, self::MAX_PAGES); $page++) {
            $data = $this->discoverPage($page, $providers, $region);
            $totalResults = $data['total_results'];

            foreach ($data['results'] as $i => $movie) {
                $position = ($page - 1) * self::PAGE_SIZE + $i;
                if ($position >= $start && $position < $end) {
                    $items[] = $movie;
                }
            }

            if ($page >= $data['total_pages']) {
                break;
            }
        }

        $available = min($totalResults, self::MAX_PAGES * self::PAGE_SIZE);

        return [
            'movies' => array_values(array_filter($items, fn ($m) => $m['poster_url'] !== null)),
            'has_more' => $end < $available,
        ];
    }

    private function discoverPage(int $page, ?array $providers, string $region): array
    {
        $language = $this->language();
        $providers = $providers ? collect($providers)->sort()->values()->all() : null;
        $cacheKey = 'tmdb:discover:'.md5(json_encode([$language, $region, $providers, $page]));

        return Cache::remember($cacheKey, now()->addHours(6), function () use ($page, $providers, $region, $language) {
            $params = [
                'language' => $language,
                'sort_by' => 'popularity.desc',
                'include_adult' => 'false',
                'vote_count.gte' => 200,
                'page' => $page,
            ];

            if ($providers) {
                $params += [
                    'with_watch_providers' => implode('|', $providers), // | = "OU"
                    'watch_region' => $region,
                    'with_watch_monetization_types' => 'flatrate', // só assinatura (não aluguel)
                ];
            }

            $data = $this->client()->get('/discover/movie', $params)->throw()->json();

            return [
                'total_pages' => $data['total_pages'],
                'total_results' => $data['total_results'],
                'results' => array_map(fn ($m) => $this->format($m), $data['results']),
            ];
        });
    }

    public function movie(int $id): array
    {
        $language = $this->language();

        return Cache::remember("tmdb:movie:$language:$id", now()->addDay(), fn () => $this->format(
            $this->client()->get("/movie/$id", ['language' => $language])->throw()->json()
        ));
    }

    private function format(array $m): array
    {
        return [
            'id' => $m['id'],
            'title' => $m['title'],
            'overview' => $m['overview'] ?? '',
            'poster_url' => ! empty($m['poster_path']) ? self::POSTER_BASE.$m['poster_path'] : null,
            'release_year' => ! empty($m['release_date']) ? substr($m['release_date'], 0, 4) : null,
            'vote_average' => round($m['vote_average'] ?? 0, 1),
        ];
    }
}
