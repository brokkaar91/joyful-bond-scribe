import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AccessibilityNotice,
  AppIcon,
  GlassCard,
  Icon,
  ScreenBackground,
  Segmented,
  SiteGuardCard,
  TAB_BAR_HEIGHT,
  Toggle,
  type IconName,
  TextButton,
  useNeedsAccessibility,
  useOnShow,
  HelpButton,
} from '@/components';
import { FEATURES, SITE_GUARD_ENABLED } from '@/config/features';
import { appName } from '@/lib/appName';
import { getSetting, listDeepPauseSchedules, setDeepPauseScheduleEnabled, setSetting } from '@/db/repositories';
import {
  daySegments,
  daysLabel,
  describeWindow,
  nextWindow,
  SCHEDULE_TEMPLATES,
  TEMPLATE_ORDER,
  type DeepPauseSchedule,
  type DeepPauseSession,
} from '@/lib/deepPause';
import { formatClock, formatHour, formatHours, formatMinutes, weekdayLetter } from '@/lib/format';
import { appLimitSummary } from '@/lib/appLimitSummary';
import { normalizeSite, SITE_SUGGESTIONS } from '@/lib/sites';
import { closedForToday, openAgainToday } from '@/services/doneForToday';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { activeApps, activeSchedules } from '@/lib/premium';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { tr, trCount } from '@/i18n';

type Tab = 'schedules' | 'apps' | 'websites';

/** Monday first; values are Date#getDay(). */
const WEEK = [1, 2, 3, 4, 5, 6, 0].map((day) => ({ day }));


/** Colours for the day bar, one per schedule in turn. */
const SEGMENT_COLORS = ['rgba(52,211,153,0.55)', 'rgba(125,211,252,0.5)', 'rgba(168,85,247,0.5)'];

/**
 * Blocks (v2): schedules, apps and websites in one place, where they used to
 * be spread over three settings screens.
 */
export default function Blocks() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const usage = useUsage();
  const settings = useSettings();

  // Other screens can open a tab directly: /blocks?tab=websites.
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>('schedules');
  useEffect(() => {
    if (params.tab === 'apps' || params.tab === 'websites' || params.tab === 'schedules') setTab(params.tab);
  }, [params.tab]);
  const [schedules, setSchedules] = useState<DeepPauseSchedule[]>([]);
  /** Apps closed until the morning with "Done for today" on a pause. */
  const [doneToday, setDoneToday] = useState<DeepPauseSession[]>([]);
  const entitled = usePremium((s) => s.entitled);
  const [now, setNow] = useState(new Date());

  useOnShow(
    useCallback(() => {
      void listDeepPauseSchedules().then((s) => {
        setSchedules(s);
        setNow(new Date());
      });
      void closedForToday().then(setDoneToday);
      // The editor may have changed which apps a block covers.
      void syncNativeWatchLists();
    }, []),
  );

  async function toggle(s: DeepPauseSchedule) {
    if (refuseLockedSchedule(s)) return;
    await setDeepPauseScheduleEnabled(s.id, !s.enabled);
    setSchedules((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)));
    await syncNativeWatchLists();
  }

  async function openAgain(session: DeepPauseSession) {
    await openAgainToday(session.packages[0]!);
    setDoneToday((prev) => prev.filter((x) => x.id !== session.id));
  }

  const colorFor = (id: string) => SEGMENT_COLORS[schedules.findIndex((s) => s.id === id) % SEGMENT_COLORS.length]!;
  const nowPct = ((now.getHours() * 60 + now.getMinutes()) / (24 * 60)) * 100;

  const chosen = usage.apps.filter((a) => a.selected);
  // What really runs: free, that is every block with the free app in it, for that app.
  const paused = activeApps(usage.apps, entitled, settings.baseline?.perAppDailyMinutes ?? {}, settings.freeApp);
  const running = activeSchedules(schedules, entitled, paused);
  const inSchedule = new Set(running.filter((s) => s.enabled).flatMap((s) => s.packages));
  const segments = daySegments(running, now);
  const nameOf = (pkg: string) => appName(pkg, usage.apps.find((a) => a.package === pkg)?.label);
  const freeApp = entitled ? undefined : usage.apps.find((a) => paused.has(a.package) && a.category !== 'ai');

  /** What a block closes: how many apps with Premium, the free app by name without. */
  function appsIn(s: DeepPauseSchedule): string {
    if (entitled) {
      return s.unbreakable
        ? trCount(s.packages.length, '{n} app · strict', '{n} apps · strict')
        : trCount(s.packages.length, '{n} app', '{n} apps');
    }
    const closes = running.find((x) => x.id === s.id)?.packages ?? [];
    if (closes.length === 0) return trCount(s.packages.length, '{n} app', '{n} apps');
    const app = closes.map(nameOf).join(', ');
    const rest = s.packages.length - closes.length;
    return rest === 0 ? app : trCount(rest, '{app} · {n} app rests', '{app} · {n} apps rest', { app });
  }

  /** One line per app: everything that happens when you open it, strongest last. */
  function modeFor(pkg: string, category: string): { text: string; color: string } {
    const done = doneToday.find((x) => x.packages.includes(pkg));
    if (done) return { text: tr('Done for today · until {time}', { time: formatClock(new Date(done.endsAt)) }), color: c.violetText };
    if (category === 'ai' && settings.isModuleOn('ai')) return { text: tr('Think first'), color: '#D8B4FE' };
    const limit = settings.appTimers[pkg] ?? 0;
    const parts = [
      ...(paused.has(pkg) ? [tr('Pause')] : []),
      ...(paused.has(pkg) && limit > 0 ? [tr('{limit} a day', { limit: formatMinutes(limit) })] : []),
      ...(inSchedule.has(pkg) ? [tr('in an App block')] : []),
    ];
    if (parts.length === 0) return { text: tr('Resting · needs Premium'), color: c.textMuted };
    return { text: parts.join(' · '), color: paused.has(pkg) ? c.textSecondary : c.link };
  }

  return (
    <ScreenBackground>
      <View style={[styles.header, { paddingTop: insets.top + space.base }]}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[t.title, { flex: 1, fontSize: 30, lineHeight: 34, color: c.textPrimary }]}>
            {tr('Blocks')}
          </Text>
          <HelpButton spot={tab === 'websites' ? 'websites' : tab === 'apps' ? 'blocksApps' : 'blocks'} />
        </View>
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'schedules', label: tr('App block') },
            { value: 'apps', label: tr('Apps') },
            { value: 'websites', label: tr('Site block') },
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
            {doneToday.length > 0 ? (
              <GlassCard style={[styles.card, { backgroundColor: c.violetTint, borderColor: c.violetBorder }]}>
                <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>{tr('Done for today')}</Text>
                {doneToday.map((x) => {
                  const pkg = x.packages[0]!;
                  return (
                    <View key={x.id} style={styles.row}>
                      <AppIcon packageName={pkg} label={nameOf(pkg)} size={36} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={[t.bodyMedium, { color: c.textPrimary }]}>{nameOf(pkg)}</Text>
                        <Text style={[t.caption, { color: c.textSecondary }]}>{tr('closed until {time}', { time: formatClock(new Date(x.endsAt)) })}</Text>
                      </View>
                      <TextButton label={tr('Open again')} accessibilityHint={nameOf(pkg)} onPress={() => void openAgain(x)} />
                    </View>
                  );
                })}
              </GlassCard>
            ) : null}
            <GlassCard style={styles.card}>
              <View style={styles.between}>
                <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>{tr('Today at a glance')}</Text>
                <Text style={[t.caption, { fontWeight: '700', color: c.link }]}>{tr('now {now}', { now: formatClock(now) })}</Text>
              </View>
              <View
                accessible
                accessibilityLabel={
                  segments.length === 0
                    ? tr('Nothing is blocked today')
                    : tr('Blocked today: {blocks}', {
                        blocks: segments
                          .map((s) =>
                            tr('{label}, {from} to {to}', {
                              label: schedules.find((x) => x.id === s.id)?.label,
                              from: formatHour(s.from),
                              to: formatHour(s.to),
                            }),
                          )
                          .join('; '),
                      })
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
                {[0, 6, 12, 18].map((h) => (
                  <Text key={h} style={[t.caption, { flex: 1, fontSize: 11, color: c.textSecondary }]}>{formatHour(h)}</Text>
                ))}
              </View>
            </GlassCard>

            {schedules.map((s) => {
              const win = nextWindow(s, now);
              // Free, a block without the free app rests until Premium.
              const resting = s.enabled && !running.some((x) => x.id === s.id);
              return (
                <GlassCard key={s.id} style={[styles.card, { opacity: s.enabled ? 1 : 0.65 }]}>
                  <View style={styles.row}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={tr('Edit {label}', { label: s.label })}
                      onPress={() => router.push({ pathname: '/settings/block-editor', params: { id: s.id } })}
                      style={[styles.row, { flex: 1 }]}
                    >
                      <View style={[styles.iconTile, { backgroundColor: colorFor(s.id) }]}>
                        <Icon name={iconFor(s)} size={20} color={c.textPrimary} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[t.heading, { color: c.textPrimary }]}>{s.label}</Text>
                        <Text style={[t.caption, { color: c.textSecondary }]}>
                          {resting
                            ? tr('{hours} · resting, needs Premium', { hours: formatHours(s.fromHour, s.toHour) })
                            : s.enabled
                              ? scheduleStatus(formatHours(s.fromHour, s.toHour), win, now)
                              : tr('{hours} · Off', { hours: formatHours(s.fromHour, s.toHour) })}
                        </Text>
                      </View>
                    </Pressable>
                    <Toggle value={s.enabled} onChange={() => void toggle(s)} label={s.label} />
                  </View>
                  <View style={styles.daysAndApps}>
                    <View style={styles.dayRow} accessible accessibilityLabel={trCount(s.days.length, '{n} day a week', '{n} days a week')}>
                      {WEEK.map((d, i) => {
                        const on = s.days.includes(d.day);
                        return (
                          <View key={i} style={[styles.dayDot, { backgroundColor: on ? c.accent : 'rgba(255,255,255,0.08)' }]}>
                            <Text style={[t.caption, { fontSize: 12, fontWeight: '700', color: on ? c.textOnAccent : c.textSecondary }]}>
                              {weekdayLetter(d.day)}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                    <Text style={[t.caption, { flexShrink: 1, textAlign: 'right', color: c.textSecondary }]}>{appsIn(s)}</Text>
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
              <Text style={[t.button, { color: c.textPrimary }]}>{tr('New block')}</Text>
            </Pressable>

            <View style={{ gap: space.sm }}>
              <Text accessibilityRole="header" style={[t.heading, { color: c.textPrimary }]}>{tr('Start from a template')}</Text>
              <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>
                {freeApp
                  ? tr('Ready to go: {app} closes at the right time. With Premium, your social media, video and games close too.', { app: nameOf(freeApp.package) })
                  : tr('Ready to go: social media, video and games blocked at the right time. Change anything before you save.')}
              </Text>
              {TEMPLATE_ORDER.map((key) => {
                const tpl = SCHEDULE_TEMPLATES[key];
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={tr('New block from template: {label}', { label: tpl.label })}
                    onPress={() => router.push({ pathname: '/settings/block-editor', params: { template: key } })}
                    style={({ pressed }) => [
                      styles.template,
                      { backgroundColor: c.glass, borderColor: c.glassBorder, opacity: pressed ? 0.85 : 1 },
                    ]}
                  >
                    <View style={[styles.templateIcon, { backgroundColor: c.violetTint }]}>
                      <Icon name={tpl.icon} size={24} color={c.violetText} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[t.heading, { fontSize: 17, color: c.textPrimary }]}>{tpl.label}</Text>
                      {/* Two texts, so the hours stay together when they do not fit next to the days. */}
                      <View style={styles.templateWhen}>
                        <Text style={[t.caption, { fontSize: 14, color: c.link }]}>{daysLabel(tpl.days)}</Text>
                        <Text style={[t.caption, { fontSize: 14, color: c.link }]}>{formatHours(tpl.fromHour, tpl.toHour)}</Text>
                      </View>
                      <Text style={[t.caption, { color: c.textSecondary }]}>{tpl.description}</Text>
                    </View>
                    <View style={[styles.templatePlus, { borderColor: c.glassBorder }]}>
                      <Icon name="plus" size={20} color={c.accent} strokeWidth={2.4} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {tab === 'apps' ? (
          <>
            <Text style={[t.body, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
              {tr('Every app you chose, and what happens when you open it.')}
            </Text>
            {chosen.length === 0 ? (
              <GlassCard>
                <Text style={[t.heading, { color: c.textPrimary }]}>{tr('No apps chosen yet')}</Text>
              </GlassCard>
            ) : (
              chosen.map((a) => {
                const mode = modeFor(a.package, a.category);
                return (
                  <Pressable
                    key={a.package}
                    accessibilityRole="button"
                    accessibilityLabel={tr('{label}: {text}', { label: appName(a.package, a.label), text: mode.text })}
                    onPress={() => router.push('/settings/apps')}
                  >
                    <GlassCard style={[styles.row, styles.appCard]}>
                      <AppIcon packageName={a.package} label={appName(a.package, a.label)} size={40} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[t.heading, { color: c.textPrimary }]}>{appName(a.package, a.label)}</Text>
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
              <Text style={[t.button, { color: c.textPrimary }]}>{tr('Choose apps')}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${tr('App limit')}, ${appLimitSummary(settings.appTimers)}`}
              onPress={() => router.push('/settings/budget')}
            >
              <GlassCard style={styles.row}>
                <Icon name="bars" size={22} color={c.accent} strokeWidth={2.1} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[t.heading, { color: c.textPrimary }]}>{tr('App limit')}</Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>{appLimitSummary(settings.appTimers)}</Text>
                </View>
                <Icon name="chev" size={18} color={c.textSecondary} />
              </GlassCard>
            </Pressable>
          </>
        ) : null}

        {tab === 'websites' ? <WebsitesPanel /> : null}
      </ScrollView>
    </ScreenBackground>
  );
}

/**
 * Websites: the user's own block list, plus the AI-sites switch. Only the
 * address in the browser is read, and only while there is something here.
 */
function WebsitesPanel() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const [sites, setSites] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  useOnShow(
    useCallback(() => {
      void getSetting<string[]>('blockedSites', []).then(setSites);
    }, []),
  );

  async function save(next: string[]) {
    setSites(next);
    await setSetting('blockedSites', next);
    await syncNativeWatchLists();
  }

  function add(input: string) {
    if (!requirePremium('websites')) return;
    const site = normalizeSite(input);
    if (!site) {
      setError(tr('That doesn’t look like a website address, like reddit.com'));
      return;
    }
    setError(null);
    setDraft('');
    if (!sites.includes(site)) void save([...sites, site]);
    // Adding a site means "block it": a list that blocks nothing is a dead end.
    if (!settings.isModuleOn('websites')) void settings.setModule('websites', true).then(() => syncNativeWatchLists());
  }

  const suggestions = SITE_SUGGESTIONS.filter((s) => !sites.includes(s));
  const websitesOn = settings.isModuleOn('websites');
  const needsAccessibility = useNeedsAccessibility();

  return (
    <>
      {SITE_GUARD_ENABLED ? <SiteGuardCard /> : null}
      {needsAccessibility && (websitesOn || settings.isModuleOn('browserAi')) ? (
        <AccessibilityNotice feature={tr('Site block')} />
      ) : null}
      <GlassCard style={[styles.row, styles.card]}>
        <Icon name="globe" size={22} color={c.link} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Site block')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {websitesOn ? tr('The sites below are blocked in your browser.') : tr('Off — the list is kept, nothing is blocked.')}
          </Text>
        </View>
        <Toggle
          value={websitesOn}
          label={tr('Site block')}
          onChange={(v) => {
            if (v && !requirePremium('websites')) return;
            void settings.setModule('websites', v).then(() => syncNativeWatchLists());
          }}
        />
      </GlassCard>

      <GlassCard style={[styles.card, { opacity: websitesOn ? 1 : 0.55 }]}>
        <Text nativeID="add-site" style={[t.heading, { color: c.textPrimary }]}>{tr('Block a website')}</Text>
        <View style={styles.row}>
          <TextInput
            accessibilityLabelledBy="add-site"
            value={draft}
            onChangeText={(v) => {
              setDraft(v);
              setError(null);
            }}
            onSubmitEditing={() => add(draft)}
            placeholder="reddit.com"
            placeholderTextColor={c.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="done"
            style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Add website')}
            onPress={() => add(draft)}
            style={[styles.addBtn, { backgroundColor: c.accent }]}
          >
            <Icon name="plus" size={20} color={c.textOnAccent} strokeWidth={2.4} />
          </Pressable>
        </View>
        {error ? (
          <Text accessibilityLiveRegion="polite" style={[t.caption, { color: c.amber }]}>{error}</Text>
        ) : null}
        {suggestions.length > 0 ? (
          <View style={styles.templates}>
            {suggestions.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={tr('Block {site}', { site: s })}
                onPress={() => add(s)}
                style={[styles.siteChip, { backgroundColor: c.glass, borderColor: c.glassBorder }]}
              >
                <Icon name="plus" size={14} color={c.accent} strokeWidth={2.4} />
                <Text style={[t.button, { fontSize: 14, color: c.textPrimary }]}>{s}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </GlassCard>

      {sites.length > 0 ? (
        <GlassCard padded={false} style={styles.siteList}>
          {sites.map((site, i) => (
            <View key={site} style={[styles.siteRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
              <AppIcon packageName="" label={site} size={36} site />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[t.heading, { color: c.textPrimary }]}>{site}</Text>
                <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Always · every browser listed below')}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr('Stop blocking {site}', { site })}
                onPress={() => void save(sites.filter((x) => x !== site))}
                style={styles.remove}
              >
                <Icon name="close" size={18} color={c.textSecondary} />
              </Pressable>
            </View>
          ))}
        </GlassCard>
      ) : null}

      {FEATURES.browserAi ? (
      <GlassCard style={[styles.row, styles.card]}>
        <Icon name="bulb" size={22} color="#D8B4FE" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('AI sites in your browser')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {tr('ChatGPT, Gemini and others get the same Think first question as the apps.')}
          </Text>
        </View>
        <Toggle
          value={settings.isModuleOn('browserAi')}
          label={tr('Think first on AI sites')}
          onChange={(v) => {
            if (v && !requirePremium('browserAi')) return;
            void settings.setModule('browserAi', v).then(() => syncNativeWatchLists());
          }}
        />
      </GlassCard>
      ) : null}

      <View style={[styles.row, { alignItems: 'flex-start' }]}>
        <Icon name="eye" size={16} color={c.textSecondary} />
        <Text style={[t.caption, { flex: 1, color: c.textSecondary }]}>
          {tr('To do this, ScreenLimit reads only the address in Chrome, Samsung Internet, Firefox, Brave and Edge — never the page — and only while something is on this list. It never leaves your phone.')}
        </Text>
      </View>
    </>
  );
}

function iconFor(s: DeepPauseSchedule): IconName {
  if (s.fromHour >= 20 || (s.fromHour > s.toHour && s.toHour <= 9)) return 'moon';
  // The names people give it, in the app's four languages.
  if (/study|school|learn|homework|stud(?:ie|er|ium)|leren|huiswerk|lern|schule|uni|hausaufgabe|étud|ecole|école|cours|devoirs|révis/i.test(s.label)) return 'book';
  return 'cal';
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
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
  daysAndApps: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: space.sm },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 84,
    padding: space.base,
    borderRadius: 22,
    borderWidth: 1,
  },
  siteChip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: 14,
    borderRadius: MIN_TOUCH / 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  templateWhen: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  templateIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  templatePlus: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  appCard: { borderRadius: 20, paddingVertical: space.md },
  input: { flex: 1, minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
  addBtn: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  siteList: { paddingHorizontal: space.base, borderRadius: 22 },
  siteRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
  remove: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});

/**
 * One line per block: its hours plus what is happening now, without saying
 * the hours twice ("22:00 – 07:00 · Today 22:00 – 07:00").
 */
function scheduleStatus(range: string, win: ReturnType<typeof nextWindow>, now: Date): string {
  if (!win) return range;
  if (win.active) return tr('{range} · on now', { range });
  const minutes = Math.round((win.start.getTime() - now.getTime()) / 60_000);
  // Within three hours describeWindow counts down; later it names the day and hours.
  return minutes < 180 ? `${range} · ${describeWindow(win, now).split(' · ')[0]!.toLowerCase()}` : describeWindow(win, now);
}
