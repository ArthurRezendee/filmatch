import { Image } from 'expo-image';
import { ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/text';
import { Button, Icon, IconName } from '@/components/ui';
import { Wordmark } from '@/components/wordmark';
import { useLayout } from '@/lib/layout';
import { colors, fonts, radius, space } from '@/lib/theme';
import { Device, detectDevice, installPrompt, isIosSafari } from '@/lib/web';

const APK_URL = '/downloads/filmatch.apk';

/** Página de entrada da versão web: o que é o app e como instalar no celular. */
export function Landing({ onContinue }: { onContinue: () => void }) {
  const { wide, tall } = useLayout();
  const [device] = useState<Device>(detectDevice);
  const canPrompt = useSyncExternalStore(installPrompt.subscribe, installPrompt.available, () => false);
  const [hasApk, setHasApk] = useState(false);

  // O botão do APK só aparece se o arquivo estiver no servidor
  useEffect(() => {
    fetch(APK_URL, { method: 'HEAD' })
      .then((r) => setHasApk(r.ok && !(r.headers.get('content-type') ?? '').includes('text/html')))
      .catch(() => {});
  }, []);

  const ios = <IosInstall key="ios" safari={isIosSafari()} />;
  const android = (
    <AndroidInstall key="android" canPrompt={canPrompt} hasApk={hasApk} onPrompt={() => installPrompt.show()} />
  );
  const install = device === 'ios' ? [ios] : device === 'android' ? [android] : [ios, android];

  const intro = (
    <View style={[styles.hero, wide && styles.heroWide]}>
      <AppText variant="display" style={wide && styles.displayWide}>
        Escolham o filme sem discussão.
      </AppText>
      <AppText variant="body" color={colors.textMuted}>
        Um jeito rápido de decidir o que assistir juntos, deslizando filmes como num app de match.
      </AppText>
    </View>
  );

  const steps = (
    <View style={styles.section}>
      <AppText variant="overline" color={colors.accent}>
        Como funciona
      </AppText>
      <Step n={1}>Crie uma sala e marque os streamings que vocês têm.</Step>
      <Step n={2}>Mande o link pra quem vai assistir com você.</Step>
      <Step n={3}>Deslizem os filmes. Quando a maioria curtir o mesmo, tá escolhido.</Step>
    </View>
  );

  const installSection = (
    <View style={styles.section}>
      <AppText variant="overline" color={colors.accent}>
        Instale no celular
      </AppText>
      {device === 'desktop' && (
        <AppText variant="body" color={colors.textMuted}>
          Abra <B>{typeof window !== 'undefined' ? window.location.host : 'este endereço'}</B> no celular pra instalar.
          É grátis e não precisa de loja.
        </AppText>
      )}
      {install}
    </View>
  );

  const footer = (
    <View style={styles.footer}>
      <Button title="Usar no navegador" variant="secondary" onPress={onContinue} style={wide ? styles.ctaWide : undefined} />
      <AppText variant="caption" color={colors.textFaint} align={wide ? 'left' : 'center'}>
        Filmes e pôsteres: TMDB. Onde assistir: JustWatch.{'\n'}Este app usa a API do TMDB, mas não é endossado nem
        certificado pelo TMDB.
      </AppText>
    </View>
  );

  const brand = (
    <View style={styles.brand}>
      <Image source={require('@/assets/images/icon.png')} style={styles.appIcon} />
      <Wordmark />
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={[styles.content, wide && styles.contentWide, (wide || tall) && styles.centered]}>
        {wide ? (
          <>
            {brand}
            <View style={styles.columns}>
              <View style={styles.left}>
                {intro}
                {steps}
                {footer}
              </View>
              <View style={styles.right}>{installSection}</View>
            </View>
          </>
        ) : (
          <>
            {brand}
            {intro}
            {steps}
            {installSection}
            {footer}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function IosInstall({ safari }: { safari: boolean }) {
  return (
    <Card icon="smartphone" title="iPhone">
      {safari ? (
        <>
          <Instruction icon="share">
            Toque em <B>Compartilhar</B>, na barra do Safari.
          </Instruction>
          <Instruction icon="plus-square">
            Escolha <B>Adicionar à Tela de Início</B>.
          </Instruction>
          <Instruction icon="check">
            Pronto: o Filmatch abre em tela cheia, como um app.
          </Instruction>
        </>
      ) : (
        <Instruction icon="compass">
          Abra este link no <B>Safari</B>. Só por ele dá pra adicionar o app à tela de início.
        </Instruction>
      )}
    </Card>
  );
}

function AndroidInstall({ canPrompt, hasApk, onPrompt }: { canPrompt: boolean; hasApk: boolean; onPrompt: () => void }) {
  return (
    <Card icon="smartphone" title="Android">
      {canPrompt ? (
        <Button title="Instalar app" icon="download" onPress={onPrompt} />
      ) : (
        <>
          <Instruction icon="more-vertical">
            No <B>Chrome</B>, toque no menu <B>⋮</B>.
          </Instruction>
          <Instruction icon="download">
            Escolha <B>Instalar app</B> (ou <B>Adicionar à tela inicial</B>).
          </Instruction>
        </>
      )}
      {hasApk && (
        <Button
          title="Baixar APK"
          variant="secondary"
          icon="package"
          onPress={() => window.location.assign(APK_URL)}
        />
      )}
    </Card>
  );
}

function Card({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Icon name={icon} size={18} color={colors.accent} />
        <AppText variant="heading">{title}</AppText>
      </View>
      {children}
    </View>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.badge}>
        <AppText variant="label" color={colors.onAccent}>
          {n}
        </AppText>
      </View>
      <AppText variant="body" style={styles.flex}>
        {children}
      </AppText>
    </View>
  );
}

function Instruction({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.instructionIcon}>
        <Icon name={icon} size={16} color={colors.text} />
      </View>
      <AppText variant="body" color={colors.textMuted} style={styles.flex}>
        {children}
      </AppText>
    </View>
  );
}

/** Destaque dentro de um parágrafo. */
function B({ children }: { children: ReactNode }) {
  return <AppText style={{ fontFamily: fonts.semibold }}>{children}</AppText>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: space.xl, gap: space.xxl, maxWidth: 520, width: '100%', alignSelf: 'center' },
  contentWide: { maxWidth: 1080, padding: space.xxxl },
  centered: { justifyContent: 'center' },
  columns: { flexDirection: 'row', gap: space.xxxl * 1.5, alignItems: 'flex-start' },
  left: { flex: 1.1, gap: space.xxl },
  right: { flex: 1 },
  heroWide: { gap: space.xl },
  displayWide: { fontSize: 64, lineHeight: 66, letterSpacing: -2.4 },
  ctaWide: { alignSelf: 'flex-start' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  appIcon: { width: 40, height: 40, borderRadius: radius.md },
  hero: { gap: space.lg },
  section: { gap: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  badge: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    gap: space.lg,
    padding: space.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  instructionIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { gap: space.lg, paddingBottom: space.xl },
});
