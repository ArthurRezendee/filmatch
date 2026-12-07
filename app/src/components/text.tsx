import { Text, TextProps } from 'react-native';

import { colors, type, TypeVariant } from '@/lib/theme';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
};

/** Único componente de texto do app: sempre com uma variante da escala tipográfica. */
export function AppText({ variant = 'body', color = colors.text, align, style, ...rest }: Props) {
  return <Text {...rest} style={[type[variant], { color, textAlign: align }, style]} />;
}
