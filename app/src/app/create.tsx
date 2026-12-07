import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/screen-header';
import { AppText } from '@/components/text';
import { Button, Icon, ProviderLogo } from '@/components/ui';
import { api, ApiError, Provider } from '@/lib/api';
import { storage } from '@/lib/storage';
import { useLayout } from '@/lib/layout';
import { colors, radius, space } from '@/lib/theme';

export default function CreateRoom() {
  const { wide } = useLayout();
  const columns = wide ? 4 : 3;
  const { name } = useLocalSearchParams<{ name: string }>();
  const [providers, setProviders] = useState<Provider[] | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getProviders()
      .then(setProviders)
      .catch(() => {
        setProviders([]);
        setError('Não deu pra carregar os streamings. A sala vai mostrar todos os filmes.');
      });
  }, []);

  const toggle = (id: number) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const session = await api.createRoom(name, selected);
      await storage.saveSession(session.room.code, { token: session.token, participant: session.participant });
      router.replace({ pathname: '/room/[code]', params: { code: session.room.code } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível conectar ao servidor.');
      setCreating(false);
    }
  };

  const count = selected.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={[styles.page, wide && styles.pageWide]}>
        <ScreenHeader />
      </View>
      <ScrollView contentContainerStyle={[styles.page, styles.content, wide && styles.pageWide]}>
        <View style={styles.header}>
          <AppText variant="overline" color={colors.accent}>
            Nova sala
          </AppText>
          <AppText variant="title">Onde vocês assistem?</AppText>
          <AppText variant="body" color={colors.textMuted}>
            Só entram filmes disponíveis nos streamings marcados. Sem nenhum marcado, vale qualquer filme.
          </AppText>
        </View>

        {providers === null ? (
          <ActivityIndicator color={colors.accent} style={styles.loader} />
        ) : (
          <View style={styles.grid}>
            {providers.map((p) => {
              const on = selected.includes(p.id);
              return (
                <View key={p.id} style={[styles.cell, { width: `${100 / columns}%` }]}>
                <Pressable
                  onPress={() => toggle(p.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={({ pressed }) => [styles.tile, on && styles.tileOn, pressed && styles.pressed]}>
                  <ProviderLogo uri={p.logo_url} size={44} />
                  <AppText variant="caption" color={on ? colors.text : colors.textMuted} align="center" numberOfLines={2}>
                    {p.name}
                  </AppText>
                  {on && (
                    <View style={styles.check}>
                      <Icon name="check" size={12} color={colors.onAccent} />
                    </View>
                  )}
                </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {error && (
          <AppText variant="caption" color={colors.danger}>
            {error}
          </AppText>
        )}
      </ScrollView>

      <View style={[styles.page, styles.footer, wide && styles.pageWide]}>
        <Button
          title={count ? `Criar sala com ${count} streaming${count > 1 ? 's' : ''}` : 'Criar sala com todos os filmes'}
          onPress={create}
          loading={creating}
          disabled={providers === null}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  page: { maxWidth: 520, width: '100%', alignSelf: 'center', paddingHorizontal: space.xl },
  pageWide: { maxWidth: 760 },
  content: { paddingTop: space.lg, paddingBottom: space.xl, gap: space.xl },
  header: { gap: space.sm },
  loader: { marginTop: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.xs },
  cell: { padding: space.xs },
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.lg,
    paddingHorizontal: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  tileOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  pressed: { opacity: 0.8 },
  check: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { paddingVertical: space.lg },
});
