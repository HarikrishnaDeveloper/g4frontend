import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

type Piece = { vx: number; up: number; fall: number; spin: number; w: number; h: number; round: boolean; color: string; delay: number; duration: number };

function makePieces(width: number, colors: readonly string[]): Piece[] {
  return Array.from({ length: 34 }, (_, i) => {
    const round = i % 4 === 0;
    const w = round ? 7 : 6 + Math.random() * 4;
    return {
      vx: (Math.random() * 2 - 1) * width * 0.5,
      up: 120 + Math.random() * 160,
      fall: 260 + Math.random() * 160,
      spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 540),
      w,
      h: round ? 7 : 10 + Math.random() * 6,
      round,
      color: colors[i % colors.length],
      delay: Math.random() * 180,
      duration: 1700 + Math.random() * 700,
    };
  });
}

/** One burst of confetti, thrown up from the middle at height `top`. */
export function Confetti({ delay = 0, top, colors }: { delay?: number; top: number; colors: readonly string[] }) {
  const { width } = useWindowDimensions();
  const [pieces] = useState(() => makePieces(width, colors));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 2 }]}>
      {pieces.map((piece, i) => (
        <ConfettiPiece key={i} piece={piece} delay={delay} originX={width / 2} originY={top} />
      ))}
    </View>
  );
}

function ConfettiPiece({ piece, delay, originX, originY }: { piece: Piece; delay: number; originX: number; originY: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(withDelay(delay + piece.delay, withTiming(1, { duration: piece.duration, easing: Easing.out(Easing.quad) })));
  }, [p, delay, piece]);

  const style = useAnimatedStyle(() => {
    const t = p.value;
    // Thrown up, then falling under gravity, fluttering as it spins.
    const y = -piece.up * 2 * t + (2 * piece.up + piece.fall) * t * t;
    return {
      opacity: t === 0 ? 0 : t > 0.75 ? (1 - t) / 0.25 : 1,
      transform: [
        { translateX: originX + piece.vx * t },
        { translateY: originY + y },
        { rotate: `${piece.spin * t}deg` },
        // Flutter, but never flatten to exactly 0 (Android rejects a zero scale).
        { scaleX: piece.round ? 1 : Math.max(0.15, Math.abs(Math.cos(t * 18 + piece.delay))) },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: -piece.w / 2, top: 0, width: piece.w, height: piece.h, borderRadius: piece.round ? piece.w / 2 : 2, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}
