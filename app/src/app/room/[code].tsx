import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, LayoutRectangle, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { SwipeCard, SwipeCardHandle } from '@/components/swipe-card';
import { AppText } from '@/components/text';
import { Avatar, Button, EmptyState, Icon, IconButton, Input, ProviderLogo } from '@/components/ui';
import { api, ApiError, Movie, MovieBatch, Participant, Room } from '@/lib/api';
import { storage, StoredSession } from '@/lib/storage';
import { colors, radius, space } from '@/lib/theme';

const POLL_MS = 3000;

function inviteToRoom(code: string) {
  const url = Linking.createURL(`/room/${code}`);
  Share.share({ message: `Bora escolher um filme no Filmatch? Entra na sala ${code}: ${url}` });
}

export default function RoomScreen() {
  const { code: rawCode } = useLocalSearchParams<{ code: string }>();
  const code = rawCode.toUpperCase();

  const [session, setSession] = useState<StoredSession | null | undefined>(undefined);
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Sessão salva, se a pessoa já entrou nessa sala antes
  useEffect(() => {
    storage.getSession(code).then(setSession);
  }, [code]);

  // App em primeiro plano? (em segundo plano a pessoa conta como fora da sala)
  const [appState, setAppState] = useState<string>(AppState.currentState ?? 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  const token = session?.token;
  const matched = room?.status === 'matched';
  const foreground = appState !== 'background';

  // Polling do estado da sala. Com token, cada consulta também diz "ainda estou aqui".
  useEffect(() => {
    if (session === undefined || matched || !foreground) return;

    let active = true;
    const load = () =>
      api
        .getRoom(code, token)
        .then((r) => {
          if (!active) return;
          setRoom(r);
          setError(null);
        })
        .catch((e) => active && setError(e instanceof ApiError ? e.message : 'Sem conexão com o servidor.'));

    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(id);
      // Saiu da tela ou foi pro segundo plano: fica inativo até voltar
      if (token) api.leaveRoom(code, token).catch(() => {});
    };
  }, [code, token, session, matched, foreground]);

  const canInvite = room?.status === 'open' && !!session;
  const header = (
    <ScreenHeader
      title={matched ? undefined : `Sala ${code}`}
      right={
        canInvite ? (
          <Pressable onPress={() => inviteToRoom(code)} hitSlop={12} accessibilityLabel="Convidar">
            <Icon name="user-plus" size={20} color={colors.accent} />
          </Pressable>
        ) : null
      }
    />
  );

  let body: React.ReactNode;
  if (error && !room) {
    body = (
      <Centered>
        <EmptyState icon="wifi-off" title="Não deu pra abrir a sala" body={error}>
          <Button title="Voltar ao início" variant="secondary" onPress={() => router.dismissTo('/')} />
        </EmptyState>
      </Centered>
    );
  } else if (!room || session === undefined) {
    body = (
      <Centered>
        <ActivityIndicator color={colors.accent} />
      </Centered>
    );
  } else if (room.status === 'matched' && room.matched_movie) {
    body = <MatchView movie={room.matched_movie} room={room} />;
  } else if (!session) {
    body = <JoinView code={code} onJoined={setSession} onRoom={setRoom} />;
  } else {
    body = <SwipeView code={code} room={room} session={session} onRoom={setRoom} />;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.page}>
        {header}
        {body}
      </View>
    </SafeAreaView>
  );
}

/** Quem abriu o link mas ainda não entrou na sala. */
function JoinView({
  code,
  onJoined,
  onRoom,
}: {
  code: string;
  onJoined: (s: StoredSession) => void;
  onRoom: (r: Room) => void;
}) {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    storage.getName().then((saved) => saved && setName(saved));
  }, []);

  const join = async () => {
    if (!name.trim()) return setError('Diga seu nome antes de entrar.');
    setLoading(true);
    try {
      const s = await api.joinRoom(code, name.trim());
      const stored = { token: s.token, participant: s.participant };
      await storage.saveName(name.trim());
      await storage.saveSession(code, stored);
      onRoom(s.room);
      onJoined(stored);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível entrar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.joinContainer} edges={['bottom']}>
      <View style={styles.joinHeader}>
        <AppText variant="overline" color={colors.accent}>
          Convite
        </AppText>
        <AppText variant="title">Te chamaram pra escolher um filme</AppText>
        <AppText variant="body" color={colors.textMuted}>
          Entre na sala {code} e deslize os filmes. Quando a maioria curtir o mesmo, a sala fecha.
        </AppText>
      </View>
      <Input label="Seu nome" placeholder="Como te chamam" value={name} onChangeText={setName} maxLength={40} />
      <Button title="Entrar na sala" onPress={join} loading={loading} />
      {error && (
        <AppText variant="caption" color={colors.danger}>
          {error}
        </AppText>
      )}
    </SafeAreaView>
  );
}

function SwipeView({
  code,
  room,
  session,
  onRoom,
}: {
  code: string;
  room: Room;
  session: StoredSession;
  onRoom: (r: Room) => void;
}) {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exhausted, setExhausted] = useState(false);
  const [history, setHistory] = useState<{ movie: Movie; liked: boolean }[]>([]);
  const [returning, setReturning] = useState<{ id: number; from: 'left' | 'right' } | null>(null);
  const pendingSwipes = useRef<Promise<unknown>[]>([]);
  const swipeRequests = useRef(new Map<number, Promise<unknown>>());
  const cardRef = useRef<SwipeCardHandle>(null);
  const [deck, setDeck] = useState<LayoutRectangle | null>(null);
  const [hasMouse] = useState(() => Platform.OS === 'web' && !!window.matchMedia?.('(pointer: fine)').matches);

  /**
   * Busca o que falta do lote atual (o servidor já tira o que foi votado
   * e passa pro próximo lote de 50 quando este acaba).
   */
  const fetchBatch = useCallback(async () => {
    // Espera os votos em andamento chegarem, senão o servidor devolve filmes já votados
    await Promise.allSettled(pendingSwipes.current);
    pendingSwipes.current = [];
    return api.getMovies(code, session.token);
  }, [code, session.token]);

  const applyBatch = (data: MovieBatch) => {
    setMovies(data.results);
    setIndex(0);
    setExhausted(data.exhausted || data.results.length === 0);
    setLoading(false);
  };

  const failBatch = () => {
    setMovies([]);
    setExhausted(false);
    setLoading(false);
  };

  useEffect(() => {
    fetchBatch().then(applyBatch, failBatch);
  }, [fetchBatch]);

  const reload = () => {
    setLoading(true);
    fetchBatch().then(applyBatch, failBatch);
  };

  const movie = movies[index];
  const next = movies[index + 1];

  const handleSwipe = (liked: boolean) => {
    const current = movies[index];
    const request = api.swipe(code, session.token, current.id, liked).then(onRoom).catch(() => {});
    pendingSwipes.current.push(request);
    swipeRequests.current.set(current.id, request);
    setHistory((h) => [...h, { movie: current, liked }]);
    setIndex((i) => i + 1);

    // Era o último do lote: pega o próximo
    if (index + 1 >= movies.length) reload();
  };

  /** Volta o último filme votado pra tela e apaga o voto no servidor. */
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;

    setHistory((h) => h.slice(0, -1));
    setReturning({ id: last.movie.id, from: last.liked ? 'right' : 'left' });

    if (movies[index - 1]?.id === last.movie.id) {
      setIndex(index - 1);
    } else {
      // O filme era de um lote anterior: reinsere na posição atual
      setMovies((m) => [...m.slice(0, index), last.movie, ...m.slice(index)]);
    }

    // Só apaga depois que o voto original chegou no servidor
    const previous = swipeRequests.current.get(last.movie.id) ?? Promise.resolve();
    const request = previous
      .then(() => api.undoSwipe(code, session.token, last.movie.id))
      .then(onRoom)
      .catch(() => {});
    pendingSwipes.current.push(request);
  };

  // Atalhos no computador: ← passa, → curte, Z desfaz
  const keys = useRef({ undo, hasMovie: !!movie });
  useLayoutEffect(() => {
    keys.current = { undo, hasMovie: !!movie };
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || e.metaKey || e.ctrlKey) return;
      if (e.key === 'ArrowLeft' && keys.current.hasMovie) cardRef.current?.swipe(false);
      else if (e.key === 'ArrowRight' && keys.current.hasMovie) cardRef.current?.swipe(true);
      else if (e.key === 'z' || e.key === 'Z') keys.current.undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // O card mantém a proporção de pôster (2:3) e cabe no espaço disponível
  const card = deck
    ? (() => {
        const width = Math.min(deck.width, (deck.height * 2) / 3);
        return { width, height: width * 1.5 };
      })()
    : null;

  const activeCount = room.participants.filter((p) => p.active).length;

  return (
    <SafeAreaView style={styles.swipeContainer} edges={['bottom']}>
      <RoomBar participants={room.participants} room={room} />

      {activeCount < 2 && (
        <Pressable style={styles.notice} onPress={() => inviteToRoom(code)}>
          <Icon name="user-plus" size={16} color={colors.accent} />
          <AppText variant="caption" color={colors.text} style={styles.flex}>
            O match precisa de pelo menos 2 pessoas. Toque pra convidar.
          </AppText>
        </Pressable>
      )}

      <View style={styles.deck} onLayout={(e) => setDeck(e.nativeEvent.layout)}>
        {movie && card ? (
          <View style={card}>
            {next && (
              <View style={styles.nextCard}>
                <Image source={next.poster_url} style={StyleSheet.absoluteFill} contentFit="cover" />
              </View>
            )}
            <SwipeCard
              key={movie.id}
              ref={cardRef}
              movie={movie}
              onSwipe={handleSwipe}
              enterFrom={returning?.id === movie.id ? returning.from : undefined}
            />
          </View>
        ) : loading || (movie && !card) ? (
          <ActivityIndicator color={colors.accent} />
        ) : exhausted ? (
          <EmptyState
            icon="film"
            title="Você já viu tudo"
            body="Não tem mais filmes com esse filtro. Esperem o resto da sala votar ou criem uma sala nova."
          />
        ) : (
          <EmptyState icon="wifi-off" title="Não deu pra carregar os filmes">
            <Button title="Tentar de novo" variant="secondary" icon="refresh-cw" onPress={reload} />
          </EmptyState>
        )}
      </View>

      <View style={styles.actions}>
        <IconButton icon="x" tone="danger" label="Passar" disabled={!movie} onPress={() => cardRef.current?.swipe(false)} />
        <IconButton icon="rotate-ccw" size={48} label="Desfazer" disabled={!history.length || loading} onPress={undo} />
        <IconButton icon="heart" tone="accent" label="Curtir" disabled={!movie} onPress={() => cardRef.current?.swipe(true)} />
      </View>
      {hasMouse && (
        <AppText variant="caption" color={colors.textFaint} align="center" style={styles.shortcuts}>
          Atalhos: ← passar · → curtir · Z desfazer
        </AppText>
      )}
    </SafeAreaView>
  );
}

/** Barra da sala: avatares de quem está nela + streamings do filtro. */
function RoomBar({ participants, room }: { participants: Participant[]; room: Room }) {
  const active = participants.filter((p) => p.active);
  const away = participants.length - active.length;
  const shown = [...active, ...participants.filter((p) => !p.active)].slice(0, 5);

  return (
    <View style={styles.roomBar}>
      <View style={styles.people}>
        <View style={styles.avatars}>
          {shown.map((p, i) => (
            <View key={p.id} style={{ marginLeft: i === 0 ? 0 : -space.sm, zIndex: shown.length - i }}>
              <Avatar name={p.name} active={p.active} />
            </View>
          ))}
        </View>
        <AppText variant="caption" color={colors.textMuted}>
          {active.length} na sala{away > 0 ? ` · ${away} fora` : ''}
        </AppText>
      </View>

      {room.providers.length > 0 && (
        <View style={styles.providers}>
          {room.providers.slice(0, 4).map((p) => (
            <ProviderLogo key={p.id} uri={p.logo_url} label={p.name} />
          ))}
          {room.providers.length > 4 && (
            <AppText variant="caption" color={colors.textMuted}>
              +{room.providers.length - 4}
            </AppText>
          )}
        </View>
      )}
    </View>
  );
}

function MatchView({ movie, room }: { movie: Movie; room: Room }) {
  return (
    <SafeAreaView style={styles.matchContainer} edges={['bottom']}>
      <View style={styles.matchBody}>
        <AppText variant="overline" color={colors.accent} align="center">
          Deu match na sala {room.code}
        </AppText>
        {movie.poster_url && <Image source={movie.poster_url} style={styles.matchPoster} contentFit="cover" />}
        <AppText variant="title" align="center">
          {movie.title}
        </AppText>
        <View style={styles.matchMeta}>
          {movie.release_year && (
            <AppText variant="label" color={colors.textMuted}>
              {movie.release_year}
            </AppText>
          )}
          {!!movie.vote_average && (
            <View style={styles.rating}>
              <Icon name="star" size={13} color={colors.accent} />
              <AppText variant="label" color={colors.textMuted}>
                {movie.vote_average.toFixed(1)}
              </AppText>
            </View>
          )}
        </View>
      </View>
      <Button title="Criar outra sala" variant="secondary" onPress={() => router.dismissTo('/')} />
    </SafeAreaView>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={styles.centered}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  page: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.lg },
  shortcuts: { paddingBottom: space.lg, marginTop: -space.sm },
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },

  joinContainer: { flex: 1, paddingHorizontal: space.sm, justifyContent: 'center', gap: space.lg },
  joinHeader: { gap: space.sm, marginBottom: space.sm },

  swipeContainer: { flex: 1, gap: space.md },
  roomBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  people: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  avatars: { flexDirection: 'row' },
  providers: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  deck: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  nextCard: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    transform: [{ scale: 0.94 }, { translateY: space.md }],
    opacity: 0.5,
  },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xl, paddingBottom: space.lg },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space.xs },

  matchContainer: { flex: 1, paddingVertical: space.xl, gap: space.xl },
  matchBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  matchPoster: {
    width: 220,
    aspectRatio: 2 / 3,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  matchMeta: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
