import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppIcon,
  ChallengeTodayCard,
  DetoxStartCard,
  LeagueTodayCard,
  DurationSlider,
  GlassCard,
  Icon,
  InviteTodayCard,
  LogoLockup,
  PrimaryButton,
  ProgressRing,
  ScreenBackground,
  StrictShield,
  TAB_BAR_HEIGHT,
  PremiumDiamond,
  TodayDashboard,
  Toggle,
  useNeedsUsageAccess,
  type IconName,
  HelpButton,
} from '@/components';
import {
  activeDeepPauseSessions,
  deleteDeepPauseSession,
  getSetting,
  insertDeepPauseSession,
  listDeepPauseSchedules,
  listHardBlockRules,
  pausesByPackageToday,
  setDeepPauseScheduleEnabled,
} from '@/db/repositories';
import {
  describeWindow,
  isSessionActive,
  nextWindow,
  remainingMs,
  startSession,
  type DeepPauseSchedule,
  type DeepPauseSession,
} from '@/lib/deepPause';
import { filteredPackages, type FeedFilterEnabled } from '@/lib/feedFilter';
import { formatClock, formatDuration } from '@/lib/format';
import { isChallengeOver } from '@/lib/challenge';
import { FREE_LIMITS, activeApps, activeSchedules, type PremiumFeature } from '@/lib/premium';
import { FOCUS_STOPS, durationLabel } from '@/lib/slider';
import { protectionStatus } from '@/lib/protection';
import { appName } from '@/lib/appName';
import { timeBackFromTimers } from '@/lib/appTimers';
import { dayKey } from '@/lib/day';
import { buildTodaySummary } from '@/lib/todaySummary';
import { biggestWin, dayFraction, weekBars, whereItWent, wonBackSeries, type Period } from '@/lib/todayDashboard';
import { sumPackages, timeBack, type DayUsage } from '@/lib/usage';
import * as systemUsage from '@/services/usage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { usePermissions } from '@/store/permissions';
import { isPremium, requirePremium, usePremium } from '@/store/premium';
import { useAppIcons } from '@/store/icons';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { COOLDOWN_STEPS_MIN } from '@/lib/hardBlock';
import { tr, trCount } from '@/i18n';
import { DETOX_TOGETHER_ENABLED, FEATURES } from '@/config/features';
import { useDetox } from '@/store/detox';
import { maybeRequestReviewAfterWeek } from '@/services/review';


/** "30 min", "1 h" — short enough for a chip. */
function focusLabel(min: number): string {
  return durationLabel(min);
}

/**
 * Today (v2). At a glance: is blocking working, how the day is going, one
 * button to focus now, what is coming up, and the tools.
 */
/**
 * FC3 (Geoff, 2026-10-04): the shield with the apps a Focus closes around it,
 * so the card shows what it does before a word is read.
 */
function ShieldWithApps({ apps }: { apps: { pkg: string; label: string }[] }) {
  const spots = [
    { left: 0, top: 14 },
    { right: 0, top: 14 },
    { left: 0, bottom: 10 },
    { right: 0, bottom: 10 },
  ];
  return (
    <View style={styles.shieldWrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <StrictShield size={112}>
        <Icon name="lock" size={34} color="#F1EDFF" strokeWidth={2.4} />
      </StrictShield>
      {apps.map((a, i) => (
        <View key={a.pkg} style={[styles.shieldApp, spots[i]]}>
          <AppIcon packageName={a.pkg} label={a.label} size={34} />
        </View>
      ))}
    </View>
  );
}

export default function Today() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();
  const installedLabels = useAppIcons((s) => s.labels);
  const settings = useSettings();
  const perms = usePermissions();

  const [now, setNow] = useState(new Date());
  const [focusMin, setFocusMin] = useState(() => (isPremium() ? 60 : FREE_LIMITS.focusMinutes));
  const entitled = usePremium((s) => s.entitled);
  const challenge = usePremium((s) => s.challenge);
  const detox = useDetox();
  /** The session the ring shows: a strict one first, as that is what decides. */
  const [session, setSession] = useState<DeepPauseSession | null>(null);
  /** A breakable Focus running at the same time, which can still be ended. */
  const [focusSession, setFocusSession] = useState<DeepPauseSession | null>(null);
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);
  const [feedOn, setFeedOn] = useState(0);
  const [strictOn, setStrictOn] = useState(false);
  const [siteCount, setSiteCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  /** Minutes won back over this week's complete days since install; null before the first. */
  const [wonBackWeek, setWonBackWeek] = useState<number | null>(null);
  // K1a: where the time went, per period, and the week behind the tiles.
  const [period, setPeriod] = useState<Period>('day');
  const [weekDays, setWeekDays] = useState<DayUsage[]>([]);
  const [monthDays, setMonthDays] = useState<DayUsage[]>([]);
  const [pausesToday, setPausesToday] = useState<Awaited<ReturnType<typeof pausesByPackageToday>>>({ perPackage: {}, thoughtFirst: 0 });
  const [meters, setMeters] = useState<Record<string, number> | null>(null);

  const load = useCallback(async () => {
    const [list, sch, feed, rules, sites, byPackage, days] = await Promise.all([
      activeDeepPauseSessions(),
      listDeepPauseSchedules(),
      getSetting<FeedFilterEnabled>('feedFilter', {}),
      listHardBlockRules(),
      getSetting<string[]>('blockedSites', []),
      pausesByPackageToday(),
      systemUsage.week(),
    ]);
    setSiteCount(sites.length);
    setPausesToday(byPackage);
    setWeekDays(days);
    setMeters(PauseLoopNative.hasScrollMeter() ? await PauseLoopNative.getScrolledMeters(dayKey(new Date())) : null);
    setSession(list.find((x) => x.unbreakable) ?? list[list.length - 1] ?? null);
    setFocusSession([...list].reverse().find((x) => !x.unbreakable) ?? null);
    setSchedules(sch);
    // Surfaces switched on, counted only for apps the filter can actually read.
    const readable = new Set(filteredPackages(feed));
    setFeedOn(
      Object.entries(feed).filter(([k, on]) => on && readable.has(k.slice(0, k.lastIndexOf(':')))).length,
    );
    setStrictOn(rules.some((r) => r.enabled));
    setNow(new Date());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void usage.refresh();
      void load();
      if (DETOX_TOGETHER_ENABLED) void detox.refresh();
      // A week in: Google Play's review card, once, after Today has settled.
      const review = setTimeout(() => void maybeRequestReviewAfterWeek(settings.startedAt || null), 2500);
      return () => clearTimeout(review);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  // The chosen apps, and their daily minutes in the week before ScreenLimit.
  const chosen = useMemo(
    () => new Set(usage.apps.filter((a) => a.selected).map((a) => a.package)),
    [usage.apps],
  );
  const beforeDaily = useMemo(() => {
    const perApp = settings.baseline?.perAppDailyMinutes;
    return perApp ? [...chosen].reduce((sum, pkg) => sum + (perApp[pkg] ?? 0), 0) : 0;
  }, [chosen, settings.baseline]);

  // Time back this week = how far the chosen apps stayed under their
  // pre-install average, on each complete day of the last seven since install.
  useEffect(() => {
    if (beforeDaily <= 0) {
      setWonBackWeek(null);
      return;
    }
    void systemUsage.daysSince(settings.startedAt, 7).then((days) => {
      const result = timeBack(beforeDaily, days, chosen);
      setWonBackWeek(result.days > 0 ? result.totalMinutes : null);
    });
  }, [beforeDaily, chosen, settings.startedAt]);

  // The month is read only when the user asks for it.
  useEffect(() => {
    if (period !== 'month' || monthDays.length > 0) return;
    void Promise.all([systemUsage.completeDays(29), systemUsage.today()]).then(([past, current]) => setMonthDays([...past, current]));
  }, [period, monthDays.length]);

  // The apps that are really paused: every chosen one with Premium, three
  // (plus AI apps) without.
  const paused = activeApps(usage.apps, entitled, settings.baseline?.perAppDailyMinutes ?? {});
  const selected = usage.apps.filter((a) => paused.has(a.package));
  const aiCount = selected.filter((a) => a.category === 'ai').length;
  const running = isSessionActive(session, now) && session !== null;
  const protection = protectionStatus(perms);
  // Screen time comes only from the phone's own log; without access there is
  // no number to show, so none is shown.
  const needsUsage = useNeedsUsageAccess();

  async function startFocus() {
    const next = startSession({
      label: tr('Focus'),
      minutes: focusMin,
      packages: selected.map((a) => a.package),
      unbreakable: false,
      now: new Date(),
    });
    await insertDeepPauseSession(next);
    await PauseLoopNative.scheduleDeepPause(next.id, new Date(next.startedAt), new Date(next.endsAt));
    // Focus is enforced through blocks, so make sure they are on.
    if (!settings.isModuleOn('deep')) await settings.setModule('deep', true);
    await syncNativeWatchLists();
    setSession(next);
    setFocusSession(next);
    setNow(new Date());
  }

  async function endFocus() {
    // Only a breakable Focus ends early; a strict block is not cancellable —
    // that is what the user asked for.
    if (!focusSession) return;
    await deleteDeepPauseSession(focusSession.id);
    await PauseLoopNative.cancelDeepPause(focusSession.id);
    await syncNativeWatchLists();
    await load();
  }

  async function toggleSchedule(s: DeepPauseSchedule) {
    if (refuseLockedSchedule(s)) return;
    await setDeepPauseScheduleEnabled(s.id, !s.enabled);
    setSchedules((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)));
    // A schedule can cover apps that are not otherwise watched.
    await syncNativeWatchLists();
  }

  const upNext = useMemo(
    () =>
      schedules
        .map((s) => ({ s, win: nextWindow(s, now) }))
        .sort((a, b) => (a.win?.start.getTime() ?? Infinity) - (b.win?.start.getTime() ?? Infinity))
        .slice(0, 3),
    [schedules, now],
  );
  // Free, only the first block runs; the others rest until Premium.
  const runningIds = new Set(activeSchedules(schedules, entitled).map((x) => x.id));

  const budget = usage.budgetMin;

  const headline = running ? tr('You’re in focus.') : greetingFor(now);
  const sub = running
    ? tr('Your apps wait until {time}. Calls and chats still work.', { time: formatClock(new Date(session.endsAt)) })
    : needsUsage
      ? tr('Allow usage access and your screen time shows up here.')
      : budget === 0
        ? tr('Measuring your usual day first.')
        : usage.budget === 'over'
          ? tr('You’re past your goal today. That’s okay — tomorrow is new.')
          : usage.budget === 'warning'
            ? tr('Most of today’s goal is used.')
            : tr('You’re on track for your goal today.');

  // The ring is only for a running Focus or strict block: a countdown reads
  // at a glance. The day itself is told in tiles (TodayDashboard).
  const ring = running
    ? {
        progress: remainingMs(session, now) / (session.endsAt - session.startedAt),
        kicker: session.unbreakable ? tr('Strict') : tr('Focus'),
        big: formatDuration(Math.ceil(remainingMs(session, now) / 60_000)),
        small: tr('until {time}', { time: formatClock(new Date(session.endsAt)) }),
      }
    : { progress: 0, kicker: '', big: '', small: '' };

  const summary = buildTodaySummary({
    today: usage.today,
    chosen,
    budgetMin: budget,
    beforeDaily,
    wonBackWeek,
    // Letting go counts both "Let it go" and closing for something else.
    pauses: { total: usage.pauseStats.total, letGo: usage.pauseStats.letGo + usage.pauseStats.alternatives },
  });

  const labelOf = (pkg: string) => appName(pkg, usage.apps.find((a) => a.package === pkg)?.label, installedLabels[pkg]);
  const where = whereItWent({
    days: period === 'day' ? [usage.today] : period === 'week' ? (weekDays.length > 0 ? weekDays : [usage.today]) : monthDays.length > 0 ? monthDays : [usage.today],
    trendDays: weekDays.length > 0 ? [...weekDays.slice(0, -1), usage.today] : [usage.today],
    chosen,
    usualPerApp: settings.baseline?.perAppDailyMinutes ?? {},
    // Today counts only for the part of the day that has passed.
    usualDays: (period === 'day' ? 0 : period === 'week' ? 6 : 29) + dayFraction(now),
  });
  const yesterday = weekDays.length >= 2 ? weekDays[weekDays.length - 2]! : null;
  const opensYesterday = yesterday ? [...chosen].reduce((n, pkg) => n + (yesterday.opens?.[pkg] ?? 0), 0) : null;
  const metersToday = meters ? [...chosen].reduce((m, pkg) => m + (meters[pkg] ?? 0), 0) : null;
  const completeWeek = weekDays.slice(0, -1);

  const stats = [
    { label: tr('Apps blocked'), value: trCount(selected.length, '{n} app', '{n} apps'), color: c.textPrimary },
    { label: tr('Still works'), value: tr('Calls, chats'), color: c.accent },
  ];

  const tools: {
    title: string;
    detail: string;
    on: boolean;
    icon: IconName;
    href: string;
    tone: 'accent' | 'violet' | 'glass';
    premium?: PremiumFeature;
  }[] = [
    {
      title: tr('Feed filter'),
      detail:
        feedOn > 0 && settings.isModuleOn('feed')
          ? trCount(feedOn, '{n} feed hidden', '{n} feeds hidden')
          : tr('Keep the app, lose the feed'),
      on: feedOn > 0 && settings.isModuleOn('feed'),
      icon: 'filter',
      href: '/settings/feed-filter',
      tone: 'accent',
      premium: 'feed',
    },
    ...(FEATURES.ai
      ? [{
          title: tr('Think first'),
          detail: aiCount > 0 ? trCount(aiCount, 'before {n} AI app', 'before {n} AI apps') : tr('before AI apps'),
          on: settings.isModuleOn('ai'),
          icon: 'bulb' as IconName,
          href: '/settings/apps',
          tone: 'violet' as const,
        }]
      : []),
    {
      title: tr('Websites'),
      detail: siteCount > 0 ? trCount(siteCount, '{n} site blocked', '{n} sites blocked') : tr('Block sites in your browser'),
      on: (siteCount > 0 && settings.isModuleOn('websites')) || settings.isModuleOn('browserAi'),
      icon: 'globe',
      href: '/blocks?tab=websites',
      tone: 'glass',
      premium: 'websites',
    },
    {
      title: tr('Strict mode'),
      detail:
        running && session.unbreakable
          ? tr('on until {time}', { time: formatClock(new Date(session.endsAt)) })
          : tr('no stopping mid-block'),
      on: (running && session.unbreakable) || (settings.isModuleOn('hard') && strictOn),
      icon: 'lock',
      href: '/settings/hard-block',
      tone: 'glass',
      premium: 'strict',
    },
  ];

  // Focus sits right under Time back (Geoff, 2026-10-04), or on its own while running.
  const focusCard = (
    <GlassCard style={[styles.hero, !running && { borderColor: c.accentBorder, backgroundColor: 'rgba(52,211,153,0.08)' }]}>
      {running ? (
        <View style={styles.heroTop}>
          <ProgressRing size={140} stroke={11} progress={ring.progress} id="today">
            <Text style={[t.label, { fontSize: 11, color: c.textSecondary }]}>{ring.kicker}</Text>
            <Text style={[t.numeric, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>{ring.big}</Text>
            <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>{ring.small}</Text>
          </ProgressRing>
          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} accessible accessibilityLabel={tr('{label}: {value}', { label: s.label, value: s.value })}>
                <Text style={[t.caption, { color: c.textSecondary }]}>{s.label}</Text>
                <Text style={[t.stat, { color: s.color }]}>{s.value}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.shieldHead}>
          <Text accessibilityRole="header" style={[t.title, styles.shieldTitle, { color: c.textPrimary }]}>
            {tr('Shield up.')}
            {'\n'}
            <Text style={{ color: c.accent }}>{tr('Distractions out.')}</Text>
          </Text>
          <ShieldWithApps apps={selected.slice(0, 4).map((a) => ({ pkg: a.package, label: labelOf(a.package) }))} />
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, textAlign: 'center', color: c.textSecondary }]}>
            {selected.length === 0
              ? tr('Pick the apps that pull you in, and the shield closes them for the time you choose.')
              : selected.length <= 4
                ? trCount(selected.length, 'For the time you pick, this app stays closed.', 'For the time you pick, these {n} apps stay closed.')
                : tr('For the time you pick, your {n} apps stay closed.', { n: selected.length })}
          </Text>
        </View>
      )}

      {running && session.unbreakable ? (
        <View style={{ gap: space.md }}>
          <View style={styles.row}>
            <Icon name="lock" size={18} color={c.accent} />
            <Text style={[t.caption, { flex: 1, fontSize: 14, color: c.textSecondary }]}>
              {tr('Strict mode: it ends on its own. Opening an app early takes a {minutes}-minute wait.', { minutes: COOLDOWN_STEPS_MIN[0] })}
            </Text>
          </View>
          {focusSession ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void endFocus()}
              style={[styles.ghostBtn, { borderColor: 'rgba(255,255,255,0.18)' }]}
            >
              <Text style={[t.button, { color: c.textPrimary }]}>{tr('End the Focus (strict keeps going)')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : running ? (
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => void endFocus()}
            style={[styles.ghostBtn, { flex: 1, borderColor: 'rgba(255,255,255,0.18)' }]}
          >
            <Text style={[t.button, { color: c.textPrimary }]}>{tr('End early')}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.focus}>
          <DurationSlider
            label={tr('Focus length')}
            value={focusMin}
            stops={FOCUS_STOPS}
            ticks={[30, 60, 120, 240]}
            size={36}
            {...(entitled ? {} : { maxAllowed: FREE_LIMITS.focusMinutes, onLocked: () => requirePremium('focus') })}
            onChange={setFocusMin}
          />
          {!entitled ? (
            <View style={styles.freeNote}>
              <Icon name="lock" size={13} color={c.textSecondary} />
              <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
                {tr('Free: up to {n} minutes. Longer with Premium.', { n: FREE_LIMITS.focusMinutes })}
              </Text>
            </View>
          ) : null}
          {selected.length === 0 ? (
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} />
          ) : (
            <PrimaryButton
              label={tr('Shield up for {length}', { length: focusLabel(focusMin) })}
              onPress={() => void startFocus()}
            />
          )}
        </View>
      )}
    </GlassCard>
  );

  const dashboard = (
    <TodayDashboard
      afterTimeBack={focusCard}
      period={period}
      onPeriod={setPeriod}
      where={where}
      label={labelOf}
      pauses={pausesToday.perPackage}
      insight={biggestWin(where.rows, labelOf)}
      onSeeAll={() => router.push('/week')}
      minutesToday={Math.round(sumPackages(usage.today, chosen))}
      wonBackWeek={wonBackWeek}
      wonBackSeries={wonBackSeries(completeWeek, chosen, beforeDaily)}
      wonBackLine={summary.wonBack}
      wonBackGoal={timeBackFromTimers(settings.appTimers, settings.baseline?.perAppDailyMinutes ?? {}, settings.age).weekly}
      opens={summary.opens}
      opensYesterday={opensYesterday}
      letGo={summary.letGo}
      pausesTotal={usage.pauseStats.total}
      thoughtFirst={pausesToday.thoughtFirst}
      meters={metersToday}
      week={weekDays.length > 0 ? weekBars([...weekDays.slice(0, -1), usage.today], chosen, beforeDaily) : []}
      things={summary.things}
    />
  );

  return (
    <ScreenBackground>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <LogoLockup height={26} fontSize={16} />
        <View style={styles.headerRight}>
          <StatusPill status={protection} />
          <PremiumDiamond />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Settings')}
            onPress={() => router.push('/more')}
            style={[styles.iconBtn, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
          >
            <Icon name="gear" size={20} color={c.textPrimary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={c.accent}
            onRefresh={() => {
              setRefreshing(true);
              void Promise.all([usage.refresh(), load()]).finally(() => setRefreshing(false));
            }}
          />
        }
      >
        <View style={styles.hello}>
          <View style={styles.helloRow}>
            <Text style={[t.title, { flex: 1, color: c.textPrimary }]}>{headline}</Text>
            <HelpButton spot="today" />
          </View>
          <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>{sub}</Text>
          {needsUsage ? (
            <Pressable accessibilityRole="button" onPress={() => void PauseLoopNative.openUsageAccessSettings()} style={styles.link}>
              <Text style={[t.button, { fontSize: 15, color: c.link }]}>{tr('Allow usage access')}</Text>
            </Pressable>
          ) : null}
          {/* The goal lives with the greeting; the card below is about Focus only (FC3). */}
          {!running && !needsUsage && summary.goal ? (
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, fontWeight: '600', color: summary.goal.over ? c.amber : c.textPrimary }]}>
              {summary.goal.today}
            </Text>
          ) : null}
        </View>

        {!running && !needsUsage ? dashboard : null}

        {!running && !needsUsage ? null : focusCard}

        {challenge && (!isChallengeOver(challenge, now) || !challenge.resultSeen) ? (
          <ChallengeTodayCard challenge={challenge} now={now} />
        ) : null}
        <InviteTodayCard />

        {DETOX_TOGETHER_ENABLED && detox.loaded ? (
          detox.league ? (
            <LeagueTodayCard league={detox.league} />
          ) : !detox.startHidden && !detox.mine ? (
            <DetoxStartCard onHide={() => void detox.hideStart()} />
          ) : null
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
              {tr('Up next')}
            </Text>
            <Pressable accessibilityRole="link" onPress={() => router.push('/blocks')} style={styles.link}>
              <Text style={[t.button, { fontSize: 14, color: c.link }]}>{tr('All blocks')}</Text>
            </Pressable>
          </View>
          <GlassCard padded={false} style={styles.list}>
            {upNext.length === 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/blocks')}
                style={styles.listRow}
              >
                <IconTile name="plus" />
                <View style={styles.grow}>
                  <Text style={[t.heading, { color: c.textPrimary }]}>{tr('No schedules yet')}</Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>
                    {tr('Block apps at bedtime or while you work')}
                  </Text>
                </View>
                <Icon name="chev" size={18} color={c.textSecondary} />
              </Pressable>
            ) : (
              upNext.map(({ s, win }, i) => (
                <View
                  key={s.id}
                  style={[styles.listRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}
                >
                  <IconTile name={s.fromHour >= 20 || s.toHour <= 8 ? 'moon' : 'cal'} />
                  <View style={styles.grow}>
                    <Text style={[t.heading, { color: c.textPrimary }]}>{s.label}</Text>
                    <Text
                      style={[
                        t.caption,
                        { fontWeight: '600', color: s.enabled && runningIds.has(s.id) ? c.link : c.textSecondary },
                      ]}
                    >
                      {!s.enabled ? tr('Off') : runningIds.has(s.id) ? describeWindow(win, now) : tr('Resting · needs Premium')}
                    </Text>
                  </View>
                  <Toggle value={s.enabled} onChange={() => void toggleSchedule(s)} label={s.label} />
                </View>
              ))
            )}
          </GlassCard>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[t.label, { color: c.textSecondary }]}>
            {tr('Your tools')}
          </Text>
          {FEATURES.doomscroll ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('{title}, {badge}. {detail}', {
                title: tr('Doomscroll limit'),
                badge: settings.isModuleOn('doomscroll') ? tr('On') : tr('Off'),
                detail: tr('A pause in the middle of a long scroll'),
              })}
              onPress={() => router.push('/settings/doomscroll')}
              style={({ pressed }) => [
                styles.doom,
                { backgroundColor: c.accentTint, borderColor: c.accentBorder, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Icon name="wave" size={22} color={c.accent} strokeWidth={2.1} />
              <View style={styles.grow}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Doomscroll limit')}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('A pause in the middle of a long scroll')}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: settings.isModuleOn('doomscroll') ? c.accent : 'transparent' }]}>
                <Text
                  style={[
                    t.caption,
                    { fontSize: 12, fontWeight: '700', color: settings.isModuleOn('doomscroll') ? c.textOnAccent : c.textSecondary },
                  ]}
                >
                  {settings.isModuleOn('doomscroll') ? tr('On') : tr('Off')}
                </Text>
              </View>
            </Pressable>
          ) : null}
          <View style={styles.grid}>
            {tools.map((raw) => {
              const locked = !!raw.premium && !entitled;
              const tool = raw;
              const on = !locked && tool.on;
              const badge = locked ? 'Premium' : on ? tr('On') : tr('Off');
              const surface =
                tool.tone === 'accent'
                  ? { backgroundColor: c.accentTint, borderColor: c.accentBorder }
                  : tool.tone === 'violet'
                    ? { backgroundColor: c.violetTint, borderColor: c.violetBorder }
                    : { backgroundColor: c.glass, borderColor: c.glassBorder };
              const iconColor =
                tool.tone === 'accent' ? c.accent : tool.tone === 'violet' ? '#D8B4FE' : c.link;
              return (
                <Pressable
                  key={tool.title}
                  accessibilityRole="button"
                  accessibilityLabel={tr('{title}, {badge}. {detail}', { title: tool.title, badge, detail: tool.detail })}
                  onPress={() => {
                    if (locked) requirePremium(raw.premium!);
                    else router.push(tool.href as never);
                  }}
                  style={({ pressed }) => [styles.tool, surface, { opacity: pressed ? 0.85 : 1 }]}
                >
                  <View style={styles.toolTop}>
                    <Icon name={tool.icon} size={22} color={iconColor} strokeWidth={2.1} />
                    <View style={[styles.badge, { backgroundColor: on ? c.accent : 'transparent' }]}>
                      <Text
                        style={[
                          t.caption,
                          { fontSize: 12, fontWeight: '700', color: on ? c.textOnAccent : c.textSecondary },
                        ]}
                      >
                        {badge}
                      </Text>
                    </View>
                  </View>
                  <View>
                    <Text style={[t.heading, { color: c.textPrimary }]}>{tool.title}</Text>
                    <Text style={[t.caption, { color: c.textSecondary }]}>{tool.detail}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

function IconTile({ name }: { name: IconName }) {
  const { c } = useTheme();
  return (
    <View style={[styles.iconTile, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
      <Icon name={name} size={20} color={c.textPrimary} />
    </View>
  );
}

/** Green when blocking works, amber when it is on the backup or off. */
function StatusPill({ status }: { status: ReturnType<typeof protectionStatus> }) {
  const { c, t } = useTheme();
  if (status === 'unavailable') return null;
  const ok = status === 'protected';
  const label = ok ? tr('Protected') : status === 'backup' ? tr('Backup') : tr('Paused');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('Blocking: {label}. See status', { label })}
      onPress={() => router.push('/health')}
      style={[
        styles.pill,
        ok
          ? { backgroundColor: c.glass, borderColor: c.glassBorder }
          : { backgroundColor: c.amberTint, borderColor: 'rgba(243,179,122,0.4)' },
      ]}
    >
      {ok ? <BreathingDot color={c.accent} /> : <View style={[styles.dot, { backgroundColor: c.amber }]} />}
      <Text style={[t.caption, { fontWeight: '700', color: ok ? c.textPrimary : c.amber }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * The green light breathes slowly while blocking works: alive, not alarming.
 * With "Remove animations" on it simply stays lit (CLAUDE.md rule 7).
 */
function BreathingDot({ color }: { color: string }) {
  const { reducedMotion } = useTheme();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      opacity.value = 1;
      return;
    }
    opacity.value = withRepeat(withTiming(0.3, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reducedMotion, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

function greetingFor(date: Date): string {
  const h = date.getHours();
  if (h < 6) return tr('Still up?');
  if (h < 12) return tr('Good morning');
  if (h < 18) return tr('Good afternoon');
  return tr('Good evening');
}

const styles = StyleSheet.create({
  helloRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  // Room for the status, the Premium diamond and settings on a 360 dp phone.
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: MIN_TOUCH,
    paddingHorizontal: 10,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  content: { paddingHorizontal: space.lg, paddingTop: space.md, gap: 18 },
  hello: { gap: 4 },
  hero: { gap: 18, borderRadius: 28 },
  shieldHead: { alignItems: 'center', gap: space.md },
  shieldTitle: { fontSize: 26, lineHeight: 31, textAlign: 'center' },
  shieldWrap: { width: 170, height: 150, alignItems: 'center', justifyContent: 'center' },
  shieldApp: { position: 'absolute' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  stats: { flex: 1, gap: 14 },
  focus: { gap: space.md },
  freeNote: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  row: { flexDirection: 'row', gap: space.sm },
  ghostBtn: {
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: space.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72 },
  grow: { flex: 1, gap: 2 },
  iconTile: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  doom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 76,
    borderRadius: 22,
    borderWidth: 1,
    padding: space.base,
  },
  tool: {
    width: '48.5%',
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 116,
    borderRadius: 22,
    borderWidth: 1,
    padding: space.base,
    justifyContent: 'space-between',
    gap: 10,
  },
  toolTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
});
