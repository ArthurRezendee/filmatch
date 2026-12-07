import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * URL do backend:
 * - EXPO_PUBLIC_API_URL, se definida (ex: no build do APK);
 * - na versão web publicada, o mesmo endereço da página (o servidor serve app + API);
 * - em desenvolvimento, o IP da máquina que roda o Expo (Laravel na porta 8000).
 */
function resolveBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === 'web' && !__DEV__) return `${window.location.origin}/api`;
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:8000/api`;
}

export const API_URL = resolveBaseUrl();

export type Participant = { id: number; name: string; is_host: boolean; active?: boolean };

export type Provider = { id: number; name: string; logo_url: string };

export type Movie = {
  id: number;
  title: string;
  overview: string;
  poster_url: string | null;
  release_year: string | null;
  vote_average: number;
};

export type Room = {
  code: string;
  status: 'open' | 'matched';
  providers: Provider[];
  participants: Participant[];
  matched_movie: Movie | null;
  matched_at: string | null;
};

export type Session = { token: string; participant: Participant; room: Room };

export type MovieBatch = { batch: number; results: Movie[]; exhausted: boolean };

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      ...(token ? { 'X-Participant-Token': token } : {}),
      ...init.headers,
    },
  });

  // Resposta que não é JSON (servidor fora, proxy errado) é erro, não sucesso vazio
  const isJson = (res.headers.get('content-type') ?? '').includes('application/json');
  if (res.status !== 204 && !isJson) {
    throw new ApiError('O servidor respondeu algo inesperado. Tente de novo em instantes.', res.status);
  }

  const body = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = res.status === 404 ? 'Sala não encontrada.' : body.message ?? 'Algo deu errado.';
    throw new ApiError(message, res.status);
  }
  return body as T;
}

export const api = {
  getProviders: () => request<Provider[]>('/providers'),

  createRoom: (name: string, providers: number[]) =>
    request<Session>('/rooms', { method: 'POST', body: JSON.stringify({ name, providers }) }),

  joinRoom: (code: string, name: string) =>
    request<Session>(`/rooms/${code}/join`, { method: 'POST', body: JSON.stringify({ name }) }),

  /** Com token, também avisa o servidor que a pessoa continua na sala. */
  getRoom: (code: string, token?: string) => request<Room>(`/rooms/${code}`, {}, token),

  leaveRoom: (code: string, token: string) =>
    request<unknown>(`/rooms/${code}/leave`, { method: 'POST' }, token),

  /** Filmes ainda não votados do lote atual, já embaralhados para esta pessoa. */
  getMovies: (code: string, token: string) => request<MovieBatch>(`/rooms/${code}/movies`, {}, token),

  swipe: (code: string, token: string, movieId: number, liked: boolean) =>
    request<Room>(
      `/rooms/${code}/swipes`,
      { method: 'POST', body: JSON.stringify({ movie_id: movieId, liked }) },
      token,
    ),

  undoSwipe: (code: string, token: string, movieId: number) =>
    request<Room>(`/rooms/${code}/swipes/${movieId}`, { method: 'DELETE' }, token),
};
