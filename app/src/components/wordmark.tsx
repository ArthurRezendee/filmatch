import { AppText } from '@/components/text';
import { colors } from '@/lib/theme';

/** Logotipo em texto: "filmatch" com o ponto em lilás. */
export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <AppText variant="heading" style={{ fontSize: size, lineHeight: size * 1.15 }}>
      filmatch<AppText variant="heading" color={colors.accent} style={{ fontSize: size, lineHeight: size * 1.15 }}>.</AppText>
    </AppText>
  );
}
