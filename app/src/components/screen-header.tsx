import { router } from 'expo-router';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/text';
import { Icon } from '@/components/ui';
import { colors, space } from '@/lib/theme';

/** Cabeçalho das telas internas, alinhado à largura do conteúdo (não às bordas da janela). */
export function ScreenHeader({ title, right }: { title?: string; right?: ReactNode }) {
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <View style={styles.header}>
      <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.side}>
        <Icon name="chevron-left" size={24} color={colors.text} />
      </Pressable>
      <AppText variant="bodyStrong" numberOfLines={1} style={styles.title}>
        {title ?? ''}
      </AppText>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { height: 56, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  side: { width: 40, height: 40, justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
  title: { flex: 1, textAlign: 'center' },
});
