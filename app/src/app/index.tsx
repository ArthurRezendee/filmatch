import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/text';
import { Button, Icon, Input } from '@/components/ui';
import { Landing } from '@/components/landing';
import { Wordmark } from '@/components/wordmark';
import { api, ApiError } from '@/lib/api';
import { storage } from '@/lib/storage';
import { colors, radius, space } from '@/lib/theme';
import { useLayout } from '@/lib/layout';
import { isInstalledWebApp, landingPreference } from '@/lib/web';

export default function Home() {
  const { wide, tall } = useLayout();
  // Na web, quem chega pelo navegador vê primeiro a landing (o app instalado vai direto)
  const [landing, setLanding] = useState(
    () => Platform.OS === 'web' && !isInstalledWebApp() && !landingPreference.dismissed(),
  );
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    storage.getName().then((saved) => saved && setName(saved));
  }, []);

  const create = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('Diga seu nome antes de criar a sala.');
    setError(null);
    await storage.saveName(trimmed);
    router.push({ pathname: '/create', params: { name: trimmed } });
  };

  const join = async () => {
    const trimmed = name.trim();
    if (!trimmed) return setError('Diga seu nome antes de entrar.');
    if (code.trim().length < 6) return setError('O código da sala tem 6 caracteres.');

    setError(null);
    setJoining(true);
    try {
      const session = await api.joinRoom(code.trim().toUpperCase(), trimmed);
      await storage.saveName(trimmed);
      await storage.saveSession(session.room.code, { token: session.token, participant: session.participant });
      router.push({ pathname: '/room/[code]', params: { code: session.room.code } });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Não foi possível conectar ao servidor.');
    } finally {
      setJoining(false);
    }
  };

  if (landing) {
    return (
      <Landing
        onContinue={() => {
          landingPreference.dismiss();
          setLanding(false);
        }}
      />
    );
  }

  const hero = (
    <View style={[styles.hero, wide && styles.heroWide]}>
      <AppText variant="display" style={wide && styles.displayWide}>
        Escolham o filme sem discussão.
      </AppText>
      <AppText variant="body" color={colors.textMuted}>
        Crie uma sala, mande o código pra galera e deslizem juntos. Quando a maioria curtir o mesmo filme, tá decidido.
      </AppText>
    </View>
  );

  const form = (
    <View style={[styles.form, wide && styles.formWide]}>
      <Input
        label="Seu nome"
        placeholder="Como te chamam"
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoCapitalize="words"
        returnKeyType="done"
        onSubmitEditing={create}
      />
      <Button title="Criar sala" icon="plus" onPress={create} />

      <View style={styles.divider}>
        <View style={styles.line} />
        <AppText variant="caption" color={colors.textFaint}>
          ou entre com um código
        </AppText>
        <View style={styles.line} />
      </View>

      <View style={styles.joinRow}>
        <View style={styles.flex}>
          <Input
            placeholder="K7P2QX"
            value={code}
            onChangeText={(t) => setCode(t.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={6}
            style={styles.codeInput}
            onSubmitEditing={join}
          />
        </View>
        <Button title="Entrar" variant="secondary" onPress={join} loading={joining} />
      </View>

      {Platform.OS === 'web' && !isInstalledWebApp() && (
        <Pressable onPress={() => setLanding(true)} style={styles.install}>
          <Icon name="smartphone" size={16} color={colors.accent} />
          <AppText variant="label" color={colors.accent}>
            Como instalar no celular
          </AppText>
        </Pressable>
      )}

      {error && (
        <View style={styles.error}>
          <Icon name="alert-circle" size={16} color={colors.danger} />
          <AppText variant="caption" color={colors.danger} style={styles.flex}>
            {error}
          </AppText>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView
          contentContainerStyle={[styles.container, wide && styles.containerWide, (wide || tall) && styles.centered]}
          keyboardShouldPersistTaps="handled">
          {wide ? (
            <>
              <Wordmark size={26} />
              <View style={styles.columns}>
                {hero}
                {form}
              </View>
            </>
          ) : (
            <>
              <Wordmark />
              {hero}
              {form}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    padding: space.xl,
    gap: space.xxl,
    justifyContent: 'space-between',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  containerWide: { maxWidth: 1080, padding: space.xxxl, justifyContent: 'flex-start' },
  centered: { justifyContent: 'center' },
  columns: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.xxxl * 1.5 },
  hero: { gap: space.lg, marginTop: space.xxl },
  heroWide: { flex: 1, marginTop: 0, gap: space.xl },
  displayWide: { fontSize: 64, lineHeight: 66, letterSpacing: -2.4 },
  formWide: {
    width: 400,
    padding: space.xxl,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  form: { gap: space.md },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.sm },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  joinRow: { flexDirection: 'row', gap: space.sm },
  codeInput: { letterSpacing: 4, fontSize: 18 },
  install: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingVertical: space.md },
  error: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
});
