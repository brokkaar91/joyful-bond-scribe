import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  GlassCard,
  Icon,
  ScreenBackground,
  Segmented,
  TAB_BAR_HEIGHT,
  Toggle,
  type IconName,
} from '@/components';
import { knownLabel } from '@/data/apps';
import { getSetting, listDeepPauseSchedules, setDeepPauseScheduleEnabled } from '@/db/repositories';
import {
  daySegments,
  describeWindow,
  nextWindow,
  type DeepPauseSchedule,
} from '@/lib/deepPause';
import type { FeedFilterEnabled } from '@/lib/feedFilter';
import { formatClock } from '@/lib/format';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';

type Tab = 'schedules' | 'apps' | 'websites';

/** Monday first; values are Date#getDay(). */
const WEEK = [
  { day: 1, short: 'M' },
  { day: 2, short: 'T' },
  { day: 3, short: 'W' },
  { day: 4, short: 'T' },
  { day: 5, short: 'F' },
  { day: 6, short: 'S' },
  { day: 0, short: 'S' },
];

/** Colours for the day bar, one per schedule in turn. */
const SEGMENT_COLORS = ['rgba(52,211,153,0.55)', 'rgba(125,211,252,0.5)', 'rgba(168,85,247,0.5)'];

const SURFACE_NAMES: Record<string, string> = {
  reels: 'Reels',
  shorts: 'Shorts',
  explore: 'Explore',
  'for-you': 'For You',
  'home-feed': 'the feed',
};

/**
 * Blocks (v2): schedules, apps and websites in one place, where they used to
 * be spread over three settings screens.
 */
export default function Blocks() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();
  const settings = useSettings();

  const [tab, setTab] = useState<Tab>('schedules');
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);
  const [feed, setFeed] = useState<FeedFilterEnabled>({});
  const [now, setNow] = useState(new Date());

  useFocusEffect(
    useCallback(() => {
      void Promise.all([listDeepPauseSchedules(), getSetting<FeedFilterEnabled>('feedFilter', {})]).then(
        ([s, f]) => {
          setSchedules(s);
          setFeed(f);
          setNow(new Date());
        },
      );
      // The editor may have changed which apps a block covers.
      void syncNativeWatchLists();
    }, []),
  );

  async function toggle(s: DeepPauseSchedule) {
    await setDeepPauseScheduleEnabled(s.id, !s.enabled);
    setSchedules((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)));
    await syncNativeWatchLists();
  }

  const colorFor = (id: string) => SEGMENT_COLORS[schedules.findIndex((s) => s.id === id) % SEGMENT_COLORS.length]!;
  const segments = daySegments(schedules, now);
  const nowPct = ((now.getHours() * 60 + now.getMinutes()) / (24 * 60)) * 100;

  const chosen = usage.apps.filter((a) => a.selected);
  const inSchedule = new Set(schedules.filter((s) => s.enabled).flatMap((s) => s.packages));

  function modeFor(pkg: string, category: string): { text: string; color: string } {
    if (category === 'ai') return { text: 'Think first', color: '#D8B4FE' };
    const hidden = Object.entries(feed)
      .filter(([k, on]) => on && k.startsWith(`${pkg}:`))
      .map(([k]) => SURFACE_NAMES[k.slice(pkg.length + 1)] ?? k.slice(pkg.length + 1));
    if (hidden.length > 0 && settings.isModuleOn('feed')) {
      return { text: `Feed filter · ${hidden.join(', ')} hidden`, color: c.accent };
    }
    if (inSchedule.has(pkg)) return { text: 'Blocked in your schedules', color: c.link };
    return { text: 'A moment before it opens', color: c.textSecondary };
  }

  return (
    <ScreenBackground>
      <View style={[styles.header, { paddingTop: insets.top + space.base }]}>
        <Text accessibilityRole="header" style={[t.title, { fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
          Blocks
        </Text>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'schedules', label: 'Schedules' },
            { value: 'apps', label: 'Apps' },
            { value: 'websites', label: 'Websites' },
          ]}
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl },
        ]}
      >
        {tab === 'schedules' ? (
          <>
            <GlassCard style={styles.card}>
              <View style={styles.between}>
                <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>Today at a glance</Text>
                <Text style={[t.caption, { fontWeight: '700', color: c.link }]}>now {formatClock(now)}</Text>
              </View>
              <View
                accessible
                accessibilityLabel={
                  segments.length === 0
                    ? 'Nothing is blocked today'
                    : `Blocked today: ${segments
                        .map((s) => `${schedules.find((x) => x.id === s.id)?.label}, ${hh(s.from)} to ${hh(s.to)}`)
                        .join('; ')}`
                }
                style={[styles.bar, { backgroundColor: 'rgba(255,255,255,0.06)' }]}
              >
                {segments.map((s, i) => (
                  <View
                    key={`${s.id}-${i}`}
                    style={[
                      styles.segment,
                      { left: `${(s.from / 24) * 100}%`, width: `${((s.to - s.from) / 24) * 100}%`, backgroundColor: colorFor(s.id) },
                    ]}
                  />
                ))}
                <View style={[styles.now, { left: `${nowPct}%`, backgroundColor: c.textPrimary }]} />
              </View>
              <View style={styles.hours} importantForAccessibility="no-hide-descendants">
                {['00', '06', '12', '18'].map((h) => (
                  <Text key={h} style={[t.caption, { flex: 1, fontSize: 11, color: c.textSecondary }]}>{h}</Text>
                ))}
              </View>
            </GlassCard>

            {schedules.map((s) => {
              const win = nextWindow(s, now);
              return (
                <GlassCard key={s.id} style={[styles.card, { opacity: s.enabled ? 1 : 0.65 }]}>
                  <View style={styles.row}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${s.label}`}
                      onPress={() => router.push({ pathname: '/settings/block-editor', params: { id: s.id } })}
                      style={[styles.row, { flex: 1 }]}
                    >
                      <View style={[styles.iconTile, { backgroundColor: colorFor(s.id) }]}>
                        <Icon name={iconFor(s)} size={20} color={c.textPrimary} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[t.heading, { color: c.textPrimary }]}>{s.label}</Text>
                        <Text style={[t.caption, { color: c.textSecondary }]}>
                          {hh(s.fromHour)} – {hh(s.toHour)} · {s.enabled ? describeWindow(win, now) : 'Off'}
                        </Text>
                      </View>
                    </Pressable>
                    <Toggle value={s.enabled} onChange={() => void toggle(s)} label={s.label} />
                  </View>
                  <View style={styles.row}>
                    <View style={styles.dayRow} accessible accessibilityLabel={`${s.days.length} days a week`}>
                      {WEEK.map((d, i) => {
                        const on = s.days.includes(d.day);
                        return (
                          <View key={i} style={[styles.dayDot, { backgroundColor: on ? c.accent : 'rgba(255,255,255,0.08)' }]}>
                            <Text style={[t.caption, { fontSize: 12, fontWeight: '700', color: on ? c.textOnAccent : c.textSecondary }]}>
                              {d.short}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                    <Text style={[t.caption, { marginLeft: 'auto', color: c.textSecondary }]}>
                      {s.packages.length} {s.packages.length === 1 ? 'app' : 'apps'}
                      {s.unbreakable ? ' · strict' : ''}
                    </Text>
                  </View>
                </GlassCard>
              );
            })}

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/settings/block-editor')}
              style={[styles.newBlock, { borderColor: 'rgba(255,255,255,0.25)' }]}
            >
              <Icon name="plus" size={20} color={c.accent} strokeWidth={2.4} />
              <Text style={[t.button, { color: c.textPrimary }]}>New block</Text>
            </Pressable>

            <View style={{ gap: space.sm }}>
              <Text style={[t.label, { color: c.textSecondary }]}>Or start from</Text>
              <View style={styles.templates}>
                {(
                  [
                    { key: 'study', label: 'Study', icon: 'book' },
                    { key: 'sleep', label: 'Sleep', icon: 'moon' },
                    { key: 'work', label: 'Deep work', icon: 'cal' },
                  ] as const
                ).map((tpl) => (
                  <Pressable
                    key={tpl.key}
                    accessibilityRole="button"
                    accessibilityLabel={`New block from template: ${tpl.label}`}
                    onPress={() => router.push({ pathname: '/settings/block-editor', params: { template: tpl.key } })}
                    style={[styles.template, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
                  >
                    <Icon name={tpl.icon} size={16} color={c.textPrimary} />
                    <Text style={[t.button, { fontSize: 14, color: c.textPrimary }]}>{tpl.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        ) : null}

        {tab === 'apps' ? (
          <>
            <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
              Every app you chose, and what happens when you open it.
            </Text>
            {chosen.length === 0 ? (
              <GlassCard>
                <Text style={[t.heading, { color: c.textPrimary }]}>No apps chosen yet</Text>
              </GlassCard>
            ) : (
              chosen.map((a) => {
                const mode = modeFor(a.package, a.category);
                return (
                  <Pressable
                    key={a.package}
                    accessibilityRole="button"
                    accessibilityLabel={`${a.label}: ${mode.text}`}
                    onPress={() => router.push('/settings/apps')}
                  >
                    <GlassCard style={[styles.row, styles.appCard]}>
                      <View style={[styles.appMark, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
                        <Text style={[t.heading, { color: c.textPrimary }]}>{(a.label || knownLabel(a.package) || '?').slice(0, 1)}</Text>
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[t.heading, { color: c.textPrimary }]}>{a.label}</Text>
                        <Text style={[t.caption, { fontWeight: '600', color: mode.color }]}>{mode.text}</Text>
                      </View>
                      <Icon name="chev" size={18} color={c.textSecondary} />
                    </GlassCard>
                  </Pressable>
                );
              })
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/settings/apps')}
              style={[styles.newBlock, { borderColor: 'rgba(255,255,255,0.25)' }]}
            >
              <Icon name="plus" size={20} color={c.accent} strokeWidth={2.4} />
              <Text style={[t.button, { color: c.textPrimary }]}>Choose apps</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/settings/feed-filter')}>
              <GlassCard style={[styles.row, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
                <Icon name="filter" size={22} color={c.accent} strokeWidth={2.1} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[t.heading, { color: c.textPrimary }]}>Feed filter</Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>Keep the app, lose the endless feed</Text>
                </View>
                <Icon name="chev" size={18} color={c.textSecondary} />
              </GlassCard>
            </Pressable>
          </>
        ) : null}

        {tab === 'websites' ? (
          <>
            <GlassCard style={[styles.row, styles.card]}>
              <Icon name="globe" size={22} color={c.link} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.heading, { color: c.textPrimary }]}>AI sites in your browser</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>
                  ChatGPT, Gemini and others get the same Think first question as the apps.
                </Text>
              </View>
              <Toggle
                value={settings.isModuleOn('browserAi')}
                label="Think first on AI sites"
                onChange={(v) => {
                  void settings.setModule('browserAi', v).then(() => syncNativeWatchLists());
                }}
              />
            </GlassCard>
            <GlassCard style={styles.card}>
              <Text style={[t.heading, { color: c.textPrimary }]}>Blocking any website is coming</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>
                It needs Screenlimit to read the address in your browser, so we will ask you first and
                explain exactly what is read. It never leaves your phone.
              </Text>
            </GlassCard>
          </>
        ) : null}
      </ScrollView>
    </ScreenBackground>
  );
}

function hh(h: number): string {
  return `${String(h % 24).padStart(2, '0')}:00`;
}

function iconFor(s: DeepPauseSchedule): IconName {
  if (s.fromHour >= 20 || (s.fromHour > s.toHour && s.toHour <= 9)) return 'moon';
  if (/study|school|learn/i.test(s.label)) return 'book';
  return 'cal';
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.lg, gap: 14, paddingBottom: space.sm },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.base },
  card: { gap: space.md, borderRadius: 22 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  bar: { height: 34, borderRadius: 10, overflow: 'hidden' },
  segment: { position: 'absolute', top: 0, bottom: 0 },
  now: { position: 'absolute', top: 0, bottom: 0, width: 2, borderRadius: 1 },
  hours: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  iconTile: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dayRow: { flexDirection: 'row', gap: 6 },
  dayDot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  newBlock: {
    minHeight: 64,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  templates: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  template: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 14,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appCard: { borderRadius: 20, paddingVertical: space.md },
  appMark: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
