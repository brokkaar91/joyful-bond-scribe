import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { EverydayThing } from '@/lib/everyday';
import { formatClock, formatDuration, ordinal } from '@/lib/format';
import { bars, dayAxis, minutesPerVisit, nowPosition, type Visit } from '@/lib/todayVisits';
import { startOfDay } from '@/lib/day';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import GlassCard from './GlassCard';
import Icon from './Icon';
import { useMotionOn } from './Motion';

/**
 * "Today on Instagram" on the pause (Geoff, 2026-10-12: the time lost and the
 * times opened, made beautiful). The minutes and the opens count up while
 * every earlier visit today rises as a bar on a small timeline of the day, and
 * "now" pulses where this open stands. Below it, what those minutes could
 * have been. With "Remove animations" on, it shows the end state at once.
 */

const BARS_AT = 300;
const BAR_STEP = 260;
const BAR_GROW = 480;
const PEACH = '#FFB89F';
const CORAL = '#FF8E78';
const LILAC = '#C9B4FF';

type Props = {
  appLabel: string;
  minutes: number;
  /** Times opened today, this one included. */
  opens: number;
  /** Earlier visits today (not this one). */
  visits: Visit[];
  things: EverydayThing[];
  now: number;
};

export default function TodayCard({ appLabel, minutes, opens, visits, things, now }: Props) {
  const { c, t } = useTheme();
  const motion = useMotionOn();
  const [width, setWidth] = useState(0);

  const axis = useMemo(() => dayAxis(visits, startOfDay(new Date(now)).getTime()), [visits, now]);
  const laid = useMemo(() => bars(visits, axis, now), [visits, axis, now]);
  const nowX = nowPosition(axis, now);
  const perVisit = minutesPerVisit(minutes, visits.length);
  // The numbers finish together with the last bar.
  const countMs = BARS_AT + Math.max(1, laid.length) * BAR_STEP + BAR_GROW;
  const shownMinutes = useCountUp(minutes, countMs, motion);
  const shownOpens = useCountUp(opens, countMs, motion);

  const summary = [
    tr('Today on {app}: {time}, opened {n} times.', { app: appLabel, time: formatDuration(minutes), n: opens }),
    ...visits.map((v) => tr('{clock} for {time}.', { clock: formatClock(new Date(v.at)), time: formatDuration(v.minutes) })),
  ].join(' ');

  return (
    <GlassCard style={styles.card}>
      <View accessible accessibilityLabel={summary} style={styles.top}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('Today on {app}', { app: appLabel }).toUpperCase()}</Text>
        <View style={styles.nums}>
          <View style={styles.num}>
            <View style={styles.big}>
              <Text style={[t.display, styles.bigText, { color: PEACH }]}>
                {shownMinutes < 60 ? String(shownMinutes) : formatDuration(shownMinutes)}
              </Text>
              {shownMinutes < 60 ? <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('min')}</Text> : null}
            </View>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('gone to it')}</Text>
          </View>
          <View style={[styles.num, styles.numRight, { borderLeftColor: c.glassBorder }]}>
            <Text style={[t.display, styles.bigText, { color: LILAC }]}>{`${shownOpens}×`}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>
              {opens > 1 ? tr('opened, this is the {nth}', { nth: ordinal(opens) }) : tr('the first time today')}
            </Text>
          </View>
        </View>

        <View style={styles.day} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <>
              <View style={[styles.base, { backgroundColor: c.glassBorder }]} />
              {axis.ticks.map((tick, i) => (
                <React.Fragment key={tick.label}>
                  <View style={[styles.grid, { left: tick.at * width }]} />
                  <Text
                    style={[
                      styles.tick,
                      { color: c.textMuted },
                      i === 0 ? { left: 0 } : i === axis.ticks.length - 1 ? { right: 0 } : { left: tick.at * width - 20, width: 40, textAlign: 'center' },
                    ]}
                  >
                    {tick.label}
                  </Text>
                </React.Fragment>
              ))}
              {laid.map((bar, i) => (
                <DayBar key={bar.at} x={bar.x * width} height={bar.height} delay={BARS_AT + i * BAR_STEP} motion={motion} />
              ))}
              {laid
                .filter((bar) => bar.label)
                .map((bar) => (
                  <BarLabel
                    key={`l${bar.at}`}
                    x={Math.min(width - 45, Math.max(45, bar.x * width))}
                    bottom={BASE + bar.height + 4}
                    text={`${formatClock(new Date(bar.at))} · ${formatDuration(bar.minutes)}`}
                    delay={BARS_AT + laid.indexOf(bar) * BAR_STEP + BAR_GROW}
                    motion={motion}
                  />
                ))}
              <NowDot x={nowX * width} delay={countMs} motion={motion} />
            </>
          ) : null}
        </View>

        {perVisit !== null ? (
          <Text style={[t.caption, { fontSize: 13, color: c.textSecondary }]}>
            {tr('Each time you open it, you stay about {time}.', { time: formatDuration(perVisit) })}
          </Text>
        ) : null}
      </View>

      {things.length > 0 ? (
        <>
          <Text style={[t.caption, { fontSize: 13, color: c.textSecondary }]}>{tr('{time} is as long as:', { time: formatDuration(minutes) })}</Text>
          <View style={styles.chips}>
            {things.map((thing) => (
              <View key={thing.id} accessible accessibilityLabel={`${thing.title}, ${thing.detail}`} style={[styles.chip, { backgroundColor: c.violetTint }]}>
                <View style={styles.chipIcon}>
                  <Icon name={thing.icon} size={15} color={c.violetText} />
                </View>
                <Text style={[t.bodyMedium, { fontSize: 13, color: c.textPrimary }]}>{thing.title}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </GlassCard>
  );
}

/** Counts from 0 to `target` over `ms`, easing out; the target at once without motion. */
function useCountUp(target: number, ms: number, motion: boolean): number {
  const [value, setValue] = useState(motion ? 0 : target);
  useEffect(() => {
    if (!motion) {
      setValue(target);
      return;
    }
    const started = Date.now();
    const id = setInterval(() => {
      const p = Math.min(1, (Date.now() - started) / ms);
      setValue(Math.round(target * (1 - (1 - p) ** 3)));
      if (p >= 1) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }, [target, ms, motion]);
  return value;
}

const BASE = 18;

function DayBar({ x, height, delay, motion }: { x: number; height: number; delay: number; motion: boolean }) {
  const grow = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (motion) grow.value = withDelay(delay, withTiming(1, { duration: BAR_GROW, easing: Easing.out(Easing.back(1.6)) }));
  }, [motion, delay, grow]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.value }] }));
  return <Animated.View style={[styles.bar, { left: x - 5, height }, style]} />;
}

function BarLabel({ x, bottom, text, delay, motion }: { x: number; bottom: number; text: string; delay: number; motion: boolean }) {
  const { t } = useTheme();
  const show = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (motion) show.value = withDelay(delay, withTiming(1, { duration: 300 }));
  }, [motion, delay, show]);
  const style = useAnimatedStyle(() => ({ opacity: show.value, transform: [{ translateY: 4 * (1 - show.value) }] }));
  return (
    <Animated.View style={[styles.barLabel, { left: x - 45, bottom }, style]}>
      <Text numberOfLines={1} style={[t.caption, { fontSize: 11, fontWeight: '700', color: PEACH, textAlign: 'center' }]}>
        {text}
      </Text>
    </Animated.View>
  );
}

function NowDot({ x, delay, motion }: { x: number; delay: number; motion: boolean }) {
  const { t } = useTheme();
  const pop = useSharedValue(motion ? 0 : 1);
  const ping = useSharedValue(0);
  useEffect(() => {
    if (!motion) return;
    pop.value = withDelay(delay, withSequence(withTiming(1.5, { duration: 220 }), withTiming(1, { duration: 220 })));
    ping.value = withDelay(delay + 300, withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1));
  }, [motion, delay, pop, ping]);
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const ring = useAnimatedStyle(() => ({ opacity: 0.9 * (1 - ping.value), transform: [{ scale: 1 + 1.6 * ping.value }] }));
  const label = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.value) }));
  return (
    <>
      <Animated.View style={[styles.nowLabel, { left: x - 20 }, label]}>
        <Text style={[t.caption, { fontSize: 11, fontWeight: '700', color: LILAC, textAlign: 'center' }]}>{tr('now')}</Text>
      </Animated.View>
      <Animated.View style={[styles.nowRing, { left: x - 6 }, ring]} />
      <Animated.View style={[styles.now, { left: x - 6 }, dot]} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 22, padding: space.base },
  top: { gap: space.sm },
  nums: { flexDirection: 'row', alignItems: 'flex-end' },
  num: { flex: 1 },
  numRight: { borderLeftWidth: 1, paddingLeft: space.base },
  big: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  bigText: { fontSize: 38, lineHeight: 44 },
  day: { height: 72, marginHorizontal: 2 },
  base: { position: 'absolute', left: 0, right: 0, bottom: BASE, height: 1 },
  grid: { position: 'absolute', bottom: BASE, width: 1, height: 40, backgroundColor: 'rgba(255,255,255,0.06)' },
  tick: { position: 'absolute', bottom: 0, fontSize: 10, lineHeight: 14 },
  bar: {
    position: 'absolute',
    bottom: BASE,
    width: 10,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: CORAL,
    transformOrigin: 'bottom',
  },
  barLabel: { position: 'absolute', width: 90 },
  now: { position: 'absolute', bottom: BASE - 6, width: 12, height: 12, borderRadius: 6, backgroundColor: LILAC },
  nowRing: { position: 'absolute', bottom: BASE - 6, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: LILAC },
  nowLabel: { position: 'absolute', bottom: BASE + 10, width: 40 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingLeft: 5, paddingRight: 11, borderRadius: 14 },
  chipIcon: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(168,85,247,0.22)' },
});
