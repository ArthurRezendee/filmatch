/**
 * Tokens de design do Filmatch. Toda cor, espaçamento, raio e estilo de texto
 * do app sai daqui: nada de número solto nas telas.
 */

export const colors = {
  bg: '#140F1F',
  surface: '#1E1730',
  surfaceRaised: '#2A2140',
  line: '#3A2F55',

  text: '#F4EEFF',
  textMuted: '#A99CC7',
  textFaint: '#7A6E96',

  accent: '#C4A7FF', // lilás
  accentSoft: 'rgba(196, 167, 255, 0.14)',
  onAccent: '#1E1430',

  danger: '#FF6B8B',
  dangerSoft: 'rgba(255, 107, 139, 0.14)',

};

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  heading: 'BricolageGrotesque_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
  title: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
  heading: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 24, letterSpacing: -0.3 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' },
} as const;

export type TypeVariant = keyof typeof type;
