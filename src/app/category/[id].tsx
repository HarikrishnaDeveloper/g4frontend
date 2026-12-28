import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { StagePath } from '@/components/stage-path';
import { Toast, type ToastData } from '@/components/toast';
import { LoadState } from '@/components/ui/load-state';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { UI } from '@/constants/ui';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import { canOpenStage, useAccess } from '@/lib/access';
import { localName } from '@/lib/language';
import { MAX_STARS, categoryProgress, topicStages, type StageSummary } from '@/lib/progress';
import { playSound } from '@/lib/sounds';
import { useStore } from '@/lib/store';

const PATH_INSET = 40; // horizontal padding around the stage path
const HERO_COLORS = ['#0D4C80', UI.accent, '#011C34'] as const;
const GOLD = '#FFE27A';

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data, error, reload } = useLoad('categories', api.categories);
  const { stars, language } = useStore();
  const { isPremium, freeStageLimit } = useAccess();
  const category = data?.find((c) => c.id === id);

  const [pickedTopic, setPickedTopic] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const hideToast = useCallback(() => setToast(null), []);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolledTopic = useRef<string | null>(null);

  if (!category) return <LoadState error={error || !!data} onRetry={reload} onBack={() => router.back()} />;

  const progress = categoryProgress(category, stars);
  // Opens on the topic the student is working through.
  const topic =
    category.topics.find((t) => t.id === (pickedTopic ?? progress.next?.topicId)) ?? category.topics[0];

  // Bring the stage to play next into view the first time each path lays out.
  function scrollToCurrent(y: number) {
    if (scrolledTopic.current === topic.id) return;
    scrolledTopic.current = topic.id;
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.max(0, y - 180), animated: true }));
  }

  function openStage(stage: StageSummary) {
    if (stage.status === 'LOCKED') {
      setToast({ type: 'error', message: `Finish stage ${stage.stage - 1} to unlock this one` });
      return;
    }
    if (!canOpenStage(topic.id, stage.stage, stars, isPremium, freeStageLimit)) {
      playSound('open');
      router.push('/pricing');
      return;
    }
    // Stay on this topic when coming back, even once it is complete.
    setPickedTopic(topic.id);
    playSound('open');
    router.push({ pathname: '/stage/[topicId]/[stage]', params: { topicId: topic.id, stage: stage.stage } });
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Toast toast={toast} onHide={hideToast} />

      {/* Header stays put while the path scrolls, like a game HUD. */}
      <LinearGradient colors={HERO_COLORS} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <SafeAreaView edges={['top']} style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Back">
              <Ionicons name="chevron-back" size={24} color={UI.bg} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={2}>
                {localName(category, language)}
              </Text>
              <Text style={styles.subtitle}>
                {category.subject} · {progress.questions.toLocaleString()} questions
              </Text>
            </View>
          </View>

          <View style={styles.stats}>
            <Stat index={0} icon="flag" value={`${progress.completed}/${progress.total}`} label="Stages" />
            <Stat index={1} icon="star" tint={GOLD} value={`${progress.earned}/${progress.total * MAX_STARS}`} label="Stars" />
            <Stat index={2} icon="trending-up" value={`${progress.percent}%`} label="Done" />
          </View>
          <ProgressBar percent={progress.percent} />
        </SafeAreaView>
      </LinearGradient>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.topics}>
          {category.topics.map((t) => {
            const active = t.id === topic.id;
            const done = topicStages(t, stars).filter((s) => s.status === 'COMPLETED').length;
            return (
              <Pressable
                key={t.id}
                onPress={() => setPickedTopic(t.id)}
                style={[styles.topic, active && styles.topicActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}>
                <Text style={[styles.topicName, active && { color: UI.accent }]} numberOfLines={1}>
                  {localName(t, language)}
                </Text>
                <Text style={styles.topicMeta}>
                  {done}/{t.stageCount} stages
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        key={topic.id}
        ref={scrollRef}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 24 + insets.bottom }}
        showsVerticalScrollIndicator={false}>
        <StagePath
          stages={topicStages(topic, stars)}
          onStagePress={openStage}
          horizontalInset={PATH_INSET}
          onCurrentY={scrollToCurrent}
        />
      </ScrollView>
    </View>
  );
}

function Stat({ index, icon, tint = UI.bg, value, label }: { index: number; icon: keyof typeof Ionicons.glyphMap; tint?: string; value: string; label: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(150 + index * 150).duration(700).easing(Easing.bezier(0.22, 1, 0.36, 1))} style={styles.stat}>
      <View style={styles.statIcon}>
        <Ionicons name={icon} size={15} color={tint} />
      </View>
      <View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </View>
    </Animated.View>
  );
}

// The subject's progress: fills up when the screen opens, with a shine that
// sweeps across it every few seconds.
function ProgressBar({ percent }: { percent: number }) {
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(reduceMotion ? percent : 0);
  const shine = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      fill.set(percent);
      return;
    }
    fill.set(withDelay(400, withTiming(percent, { duration: 1400, easing: Easing.bezier(0.22, 1, 0.36, 1) })));
    shine.set(withDelay(1300, withRepeat(withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1)));
  }, [percent, reduceMotion, fill, shine]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value}%` }));
  // The shine crosses in the first third of each cycle, then rests.
  const shineStyle = useAnimatedStyle(() => ({ left: `${-30 + Math.min(1, shine.value * 3) * 130}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, fillStyle]}>
        <Animated.View style={[styles.shine, shineStyle]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: UI.bg },

  hero: { borderBottomLeftRadius: 24, borderBottomRightRadius: 24, overflow: 'hidden' },
  header: { paddingHorizontal: 16, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  title: { fontSize: 22, fontWeight: '800', color: UI.bg, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 1 },

  topics: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 8 },
  topic: { maxWidth: 230, borderWidth: 1.5, borderColor: UI.border, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 13 },
  topicActive: { borderColor: UI.accent, backgroundColor: UI.accentSoft },
  topicName: { fontSize: 13.5, fontWeight: '700', color: UI.text },
  topicMeta: { fontSize: 11.5, color: UI.grey, marginTop: 2 },

  stats: { flexDirection: 'row', gap: 8, marginTop: 14 },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 9,
    borderRadius: UI.radius,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  statIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  statValue: { fontSize: 15, fontWeight: '800', color: UI.bg, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 11.5, color: 'rgba(255,255,255,0.8)' },

  track: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 14, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: GOLD, overflow: 'hidden' },
  shine: { position: 'absolute', top: 0, bottom: 0, width: '30%', backgroundColor: 'rgba(255,255,255,0.55)', transform: [{ skewX: '-20deg' }] },
});
