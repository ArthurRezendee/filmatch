import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Ref, useEffect, useImperativeHandle, useLayoutEffect, useState } from 'react';
import { Animated, Dimensions, PanResponder, StyleSheet, View } from 'react-native';

import type { Movie } from '@/lib/api';
import { colors, radius, space } from '@/lib/theme';

import { AppText } from './text';
import { Icon } from './ui';

const SCREEN_WIDTH = Dimensions.get('window').width;
const THRESHOLD = SCREEN_WIDTH * 0.3;

/** Permite que os botões ✕ / ♥ disparem a mesma animação do arraste. */
export type SwipeCardHandle = { swipe: (liked: boolean) => void };

type Props = {
  movie: Movie;
  onSwipe: (liked: boolean) => void;
  /** Card voltando de um "desfazer": entra deslizando do lado pra onde tinha saído. */
  enterFrom?: 'left' | 'right';
  ref?: Ref<SwipeCardHandle>;
};

/** Lógica imperativa do gesto, criada uma vez por card (fora do render). */
function createSwipeController(enterFrom?: 'left' | 'right') {
  const startX = enterFrom ? (enterFrom === 'right' ? 1 : -1) * SCREEN_WIDTH * 1.2 : 0;
  const position = new Animated.ValueXY({ x: startX, y: 0 });
  let onSwipe: (liked: boolean) => void = () => {};
  let done = false;

  const flyOut = (liked: boolean) => {
    if (done) return;
    done = true;
    Animated.timing(position, {
      toValue: { x: (liked ? 1 : -1) * SCREEN_WIDTH * 1.5, y: 0 },
      duration: 220,
      useNativeDriver: false,
    }).start(() => onSwipe(liked));
  };

  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8,
    onPanResponderMove: Animated.event([null, { dx: position.x, dy: position.y }], {
      useNativeDriver: false,
    }),
    onPanResponderRelease: (_, g) => {
      if (g.dx > THRESHOLD) flyOut(true);
      else if (g.dx < -THRESHOLD) flyOut(false);
      else Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  });

  const enter = () => {
    if (startX !== 0) Animated.spring(position, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
  };

  return {
    position,
    panHandlers: pan.panHandlers,
    flyOut,
    enter,
    setOnSwipe: (fn: (liked: boolean) => void) => {
      onSwipe = fn;
    },
  };
}

/** Card arrastável: direita = curtir, esquerda = passar. */
export function SwipeCard({ movie, onSwipe, enterFrom, ref }: Props) {
  const [controller] = useState(() => createSwipeController(enterFrom));
  const { position, panHandlers, flyOut } = controller;

  useLayoutEffect(() => {
    controller.setOnSwipe(onSwipe);
  }, [controller, onSwipe]);

  useEffect(() => {
    controller.enter();
  }, [controller]);

  useImperativeHandle(ref, () => ({ swipe: flyOut }), [flyOut]);

  const rotate = position.x.interpolate({
    inputRange: [-SCREEN_WIDTH, 0, SCREEN_WIDTH],
    outputRange: ['-10deg', '0deg', '10deg'],
  });
  const likeOpacity = position.x.interpolate({ inputRange: [0, THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' });
  const nopeOpacity = position.x.interpolate({ inputRange: [-THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const meta = [movie.release_year, movie.vote_average ? movie.vote_average.toFixed(1) : null];

  return (
    <Animated.View
      {...panHandlers}
      style={[styles.card, { transform: [...position.getTranslateTransform(), { rotate }] }]}>
      <Image source={movie.poster_url} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      <LinearGradient
        colors={['transparent', 'rgba(20, 15, 31, 0.75)', colors.bg]}
        locations={[0, 0.45, 1]}
        style={styles.scrim}
        pointerEvents="none"
      />

      {/* Feedback do arraste: leve tinta na cor da ação + selo com ícone */}
      <Animated.View style={[styles.tint, { backgroundColor: colors.accentSoft, opacity: likeOpacity }]} />
      <Animated.View style={[styles.tint, { backgroundColor: colors.dangerSoft, opacity: nopeOpacity }]} />
      <Animated.View style={[styles.badge, styles.badgeLeft, { backgroundColor: colors.accent, opacity: likeOpacity }]}>
        <Icon name="heart" size={26} color={colors.onAccent} />
      </Animated.View>
      <Animated.View style={[styles.badge, styles.badgeRight, { backgroundColor: colors.danger, opacity: nopeOpacity }]}>
        <Icon name="x" size={28} color={colors.onAccent} />
      </Animated.View>

      <View style={styles.info}>
        <AppText variant="title" numberOfLines={2}>
          {movie.title}
        </AppText>
        <View style={styles.meta}>
          {meta[0] && (
            <AppText variant="label" color={colors.textMuted}>
              {meta[0]}
            </AppText>
          )}
          {meta[0] && meta[1] && <View style={styles.sep} />}
          {meta[1] && (
            <View style={styles.rating}>
              <Icon name="star" size={13} color={colors.accent} />
              <AppText variant="label" color={colors.textMuted}>
                {meta[1]}
              </AppText>
            </View>
          )}
        </View>
        {!!movie.overview && (
          <AppText variant="caption" color={colors.textMuted} numberOfLines={3} style={styles.overview}>
            {movie.overview}
          </AppText>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '60%',
  },
  tint: { ...StyleSheet.absoluteFill },
  badge: {
    position: 'absolute',
    top: space.xl,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeLeft: { left: space.xl },
  badgeRight: { right: space.xl },
  info: { position: 'absolute', left: space.xl, right: space.xl, bottom: space.xl, gap: space.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sep: { width: 3, height: 3, borderRadius: 2, backgroundColor: colors.textFaint },
  rating: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  overview: { marginTop: space.xs },
});
