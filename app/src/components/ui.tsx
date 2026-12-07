import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';

import { colors, fonts, radius, space } from '@/lib/theme';

import { AppText } from './text';

export type IconName = ComponentProps<typeof Feather>['name'];

export function Icon({ name, size = 20, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <Feather name={name} size={size} color={color} />;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style }: ButtonProps) {
  const fg = variant === 'primary' ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <AppText variant="bodyStrong" color={fg}>
            {title}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

/** Botão redondo só com ícone (ações do swipe). */
export function IconButton({
  icon,
  onPress,
  tone = 'neutral',
  size = 64,
  disabled,
  label,
}: {
  icon: IconName;
  onPress: () => void;
  tone?: 'neutral' | 'accent' | 'danger';
  size?: number;
  disabled?: boolean;
  label: string;
}) {
  const palette = {
    neutral: { bg: colors.surface, fg: colors.text, border: colors.line },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    danger: { bg: colors.surface, fg: colors.danger, border: colors.line },
  }[tone];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, backgroundColor: palette.bg, borderColor: palette.border },
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Icon name={icon} size={size * 0.4} color={palette.fg} />
    </Pressable>
  );
}

export function Input({ label, style, ...props }: TextInputProps & { label?: string }) {
  return (
    <View style={styles.field}>
      {label && (
        <AppText variant="label" color={colors.textMuted}>
          {label}
        </AppText>
      )}
      <TextInput
        placeholderTextColor={colors.textFaint}
        selectionColor={colors.accent}
        {...props}
        style={[styles.input, style]}
      />
    </View>
  );
}

/** Avatar com iniciais. Apagado quando a pessoa saiu da sala. */
export function Avatar({ name, active = true, size = 32 }: { name: string; active?: boolean; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
        active ? styles.avatarActive : styles.avatarAway,
      ]}>
      <AppText variant="caption" color={active ? colors.onAccent : colors.textFaint} style={{ fontSize: size * 0.38 }}>
        {initials}
      </AppText>
    </View>
  );
}

export function ProviderLogo({ uri, size = 24, label }: { uri: string; size?: number; label?: string }) {
  return (
    <Image
      source={uri}
      accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: size * 0.25 }}
    />
  );
}

/** Mensagem de estado (vazio, erro, carregando) com ícone. */
export function EmptyState({ icon, title, body, children }: { icon: IconName; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={24} color={colors.accent} />
      </View>
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      {body && (
        <AppText variant="body" color={colors.textMuted} align="center">
          {body}
        </AppText>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: radius.md,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  ghost: { backgroundColor: 'transparent' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.4 },

  iconButton: { borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  field: { gap: space.sm },
  input: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.text,
    paddingHorizontal: space.lg,
    fontFamily: fonts.medium,
    fontSize: 16,
  },

  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  avatarActive: { backgroundColor: colors.accent },
  avatarAway: { backgroundColor: colors.surfaceRaised },

  empty: { alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, maxWidth: 360 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
});
