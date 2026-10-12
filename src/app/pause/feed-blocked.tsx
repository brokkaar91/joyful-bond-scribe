import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  FactCard,
  GlassButton,
  GlassCard,
  Icon,
  PlusOne,
  PrimaryButton,
  Reveal,
  ScreenBackground,
  StrictShield,
  thud,
  useCountUp,
  useIntro,
} from '@/components';
import { FACTS } from '@/data/facts';
import { feedSkipsLastWeek, recordFeedSkip, undoFeedSkip } from '@/db/repositories';
import { appName } from '@/lib/appName';
import { addDays, dayKey, startOfDay } from '@/lib/day';
import { skipWeek } from '@/lib/feedFilter';
import { weekdayLetter } from '@/lib/format';
import { allowFeedFor, leavePause } from '@/services/foregroundWatcher';
import { useAppIcons } from '@/store/icons';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const MINT = '#34D399';
const MINT_TEXT = '#6EE7B7';
const FEED_FACTS = FACTS.filter((f) => f.theme === 'scroll' || f.theme === 'attention' || f.theme === 'mood');

const viewLabel = (view: string): string | undefined =>
  ({
    reels: 'Reels',
    shorts: 'Shorts',
    explore: tr('Explore'),
    'for-you': tr('the For You feed'),
    'home-feed': tr('the home feed'),
  })[view];

/** "Reels", "Explore", "The For You feed": the view as a sentence starts with it. */
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The Feed filter overlay (Geoff, 2026-09-29).
 *
 * FF2: how often the user kept this feed away today, their week, and a
 * sourced fact. FF3, "You've reached the end", right after a "show it for 10
 * minutes" window ran out. Messages, search and profiles are untouched; we
 * never tap or type on the user's behalf (CLAUDE.md rule 2).
 *
 * Every overlay counts as a skip; "show it for 10 minutes" takes it back.
 */
export default function FeedBlockedScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ package?: string; view?: string; ended?: string; demo?: string; count?: string; week?: string }>();
  const labels = useAppIcons((s) => s.labels);

  const demo = params.demo === '1';
  const ended = params.ended === '1';
  const pkg = params.package ?? '';
  const appLabel = pkg ? appName(pkg, labels[pkg]) : tr('this app');
  const view = viewLabel(params.view ?? '') ?? tr('that feed');

  const today = startOfDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const [week, setWeek] = useState<number[]>(() =>
    demo ? (params.week ?? '3,5,2,6,4,5,7').split(',').map(Number) : days.map(() => 0),
  );
  const skipId = useRef<number | null>(null);
  // BS4: the feed's last posts come up and an end is stamped on it. BS5: the
  // skip counter clicks up and the week's bars spring up.
  const play = useIntro();

  useEffect(() => {
    if (!play || !ended) return;
    const timer = setTimeout(() => thud(true), 1150);
    return () => clearTimeout(timer);
  }, [play, ended]);

  useEffect(() => {
    if (demo || !pkg) return;
    void (async () => {
      try {
        skipId.current = await recordFeedSkip(pkg, params.view ?? '');
        const byDay = await feedSkipsLastWeek(pkg);
        setWeek(skipWeek(byDay, days.map(dayKey)));
      } catch {
        // The counter is a bonus: the screen still does its job without it.
      }
    })();
    // Once per overlay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No timer that sends people away on its own: the screen already covers the
  // feed, and a countdown is hard to read in time (WCAG 2.2.1). Back does the
  // same as "Back to home".
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void leavePause('home');
      return true;
    });
    return () => sub.remove();
  }, []);

  async function carryOn() {
    // Not a skip after all, and no overlay on this feed for a while.
    if (skipId.current !== null) await undoFeedSkip(skipId.current);
    if (pkg) allowFeedFor(pkg);
    await leavePause('app');
  }

  const todayCount = demo ? Number(params.count ?? week[6] ?? 0) : week[6] ?? 0;
  const weekTotal = week.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...week);
  const counted = useCountUp(todayCount, play, 600, 900);
  const fact = FEED_FACTS.length > 0 ? FEED_FACTS[(today.getDate() * 5 + todayCount) % FEED_FACTS.length]! : null;

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={styles.top}>
          {pkg ? <AppIcon packageName={pkg} label={appLabel} size={32} /> : null}
          <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textSecondary }]}>
            {appLabel}
          </Text>
          <Text style={[t.caption, { color: c.textMuted }]}>{demo ? tr('ScreenLimit · preview') : tr('Feed filter')}</Text>
        </View>

        {ended ? (
          <>
            <View style={styles.ghosts} importantForAccessibility="no-hide-descendants">
              {[0.25, 0.5, 0.8].map((o, i) => (
                <Reveal key={o} play={play} delay={i * 180} duration={900} kind="rise">
                <View style={[styles.ghost, { opacity: o }]}>
                  <View style={styles.ghostThumb} />
                  <View style={styles.ghostLines}>
                    <View style={[styles.ghostLine, { width: '70%' }]} />
                    <View style={[styles.ghostLine, { width: '45%', opacity: 0.7 }]} />
                  </View>
                </View>
                </Reveal>
              ))}
            </View>
            <View style={styles.endLine} importantForAccessibility="no-hide-descendants">
              <Reveal play={play} delay={700} duration={450} kind="growX" style={[styles.rule, { backgroundColor: c.accent }]} />
              <Reveal play={play} delay={1150} kind="pop">
                <StrictShield size={44}>
                  <Icon name="lock" size={16} color="#F1EDFF" />
                </StrictShield>
              </Reveal>
              <Reveal play={play} delay={700} duration={450} kind="growXEnd" style={[styles.rule, { backgroundColor: c.accent }]} />
            </View>
            <Reveal play={play} delay={1450} style={styles.endText}>
            <Text accessibilityRole="header" style={[t.display, styles.center, { fontSize: 32, lineHeight: 36, color: c.textPrimary }]}>
              {tr('You’ve reached the end.')}
            </Text>
            <Text style={[t.body, styles.center, { color: c.textSecondary }]}>
              {tr('{view} never ends by itself, so you gave it an end. Your messages, search and profiles in {app} are still right here.', {
                view: capitalize(view),
                app: appLabel,
              })}
            </Text>
            </Reveal>
          </>
        ) : (
          <>
            <Reveal play={play} kind="pop" style={styles.row}>
              <View style={[styles.tile, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
                <Icon name="filter" size={24} color={c.accent} strokeWidth={2.2} />
              </View>
              <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
                {tr('{view} is off. Messages, search and profiles in {app} still work.', { view: capitalize(view), app: appLabel })}
              </Text>
            </Reveal>

            <Reveal play={play} delay={250}>
            <GlassCard style={[styles.card, { borderColor: 'rgba(110,231,183,0.3)', backgroundColor: 'rgba(52,211,153,0.12)' }]}>
              <Text style={[t.label, { color: c.textMuted }]}>{tr('{view} you skipped today', { view: capitalize(view) })}</Text>
              <View style={styles.countRow} accessible accessibilityLabel={tr('{n} times today', { n: todayCount })}>
                <Text accessibilityRole="header" style={[t.numeric, { fontSize: 64, lineHeight: 68, color: MINT_TEXT }]}>
                  {tr('{n}×', { n: counted })}
                </Text>
                <Text style={[t.body, { color: c.textSecondary }]}>{todayCount > 1 ? tr('and counting') : tr('a good start')}</Text>
                {todayCount > 0 ? <PlusOne play={play} delay={1500} /> : null}
              </View>
            </GlassCard>
            </Reveal>

            <Reveal play={play} delay={450}>
            <GlassCard style={styles.card}>
              <View style={styles.between}>
                <Text style={[t.label, { color: c.textMuted }]}>{tr('This week')}</Text>
                <Text style={[t.caption, { fontWeight: '800', color: MINT_TEXT }]}>{tr('{n} skips', { n: weekTotal })}</Text>
              </View>
              <View
                style={styles.bars}
                accessible
                accessibilityLabel={tr('Skips per day this week: {list}', { list: week.join(', ') })}
              >
                {week.map((n, i) => (
                  <View key={dayKey(days[i]!)} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <Reveal
                        play={play}
                        delay={900 + i * 90}
                        kind="growY"
                        style={{
                          height: `${Math.max(6, (n / max) * 100)}%`,
                          borderRadius: 6,
                          backgroundColor: i === 6 ? MINT : 'rgba(52,211,153,0.35)',
                        }}
                      />
                    </View>
                    <Text style={[t.caption, { fontSize: 11, fontWeight: '700', color: c.textMuted }]}>
                      {weekdayLetter(days[i]!.getDay())}
                    </Text>
                  </View>
                ))}
              </View>
            </GlassCard>
            </Reveal>

            {fact ? (
              <Reveal play={play} delay={700}>
                <FactCard fact={fact} compact />
              </Reveal>
            ) : null}
          </>
        )}

        <View style={styles.spacer} />
        <Reveal play={play} delay={ended ? 1700 : 900} style={styles.buttons}>
        <PrimaryButton label={tr('Back to home')} onPress={() => void leavePause('home')} />
        <GlassButton
          label={ended ? tr('{view} for 10 more minutes', { view: capitalize(view) }) : tr('Show {view} for 10 minutes', { view })}
          onPress={() => void carryOn()}
        />
        </Reveal>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: space.md, paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tile: { width: 52, height: 52, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  card: { gap: space.sm, borderRadius: 22 },
  countRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bars: { flexDirection: 'row', gap: 6 },
  barCol: { flex: 1, alignItems: 'center', gap: 6 },
  barTrack: { width: '100%', height: 70, justifyContent: 'flex-end' },
  ghosts: { gap: space.sm, paddingTop: space.xs },
  ghost: {
    height: 74,
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  ghostThumb: { width: 54, borderRadius: 10, backgroundColor: 'rgba(167,139,250,0.25)' },
  ghostLines: { flex: 1, gap: 8, paddingTop: 4 },
  ghostLine: { height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.18)' },
  endLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { flex: 1, height: 2, opacity: 0.7 },
  center: { textAlign: 'center' },
  endText: { gap: space.md },
  buttons: { gap: space.md },
  spacer: { flexGrow: 1, minHeight: space.md },
});
