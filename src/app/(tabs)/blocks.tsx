import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassCard, HelpButton, ListRow, ScreenBackground, SelectPill, TAB_BAR_HEIGHT, useOnShow } from '@/components';
import { FEATURES } from '@/config/features';
import { getSetting, listHardBlockRules, setDeepPauseScheduleEnabled } from '@/db/repositories';
import { tr, trCount } from '@/i18n';
import { daysLabel, SCHEDULE_TEMPLATES, TEMPLATE_ORDER, type DeepPauseSchedule } from '@/lib/deepPause';
import { effectiveSettings, type DoomscrollSettings } from '@/lib/doomscroll';
import { FIRMNESS_META } from '@/lib/firmness';
import { formatHour, formatHours } from '@/lib/format';
import { appLine } from '@/lib/rulesView';
import { activeCategories, settle } from '@/lib/siteGuard';
import { syncNativeWatchLists } from '@/services/foregroundWatcher';
import { refuseLockedSchedule } from '@/services/strictGuard';
import { useApps } from '@/simple/useApps';
import { requirePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useSiteGuard } from '@/store/siteGuard';
import { space, useTheme } from '@/theme';

const VIOLET = '#C4B5FD';
const GREEN = '#6EE7B7';
const BLUE = '#7DD3FC';

/**
 * Rules (docs/EENVOUDIG.md): everything you can set, in one place. Per app
 * first; then the set times; then what holds for all your apps.
 */
export default function Rules() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const apps = useApps();
  const settings = useSettings();
  const guard = useSiteGuard((s) => s.guard);
  const params = useLocalSearchParams<{ tab?: string }>();
  const [lockRule, setLockRule] = useState(false);
  const [sites, setSites] = useState<string[]>([]);
  const [scroll, setScroll] = useState<Partial<DoomscrollSettings> | null>(null);

  // The pauses of a website still open "/blocks?tab=websites".
  useEffect(() => {
    if (params.tab !== 'websites') return;
    router.setParams({ tab: undefined });
    router.push('/settings/sites');
  }, [params.tab]);

  useOnShow(
    useCallback(() => {
      void getSetting<string[]>('blockedSites', []).then(setSites);
      void listHardBlockRules().then((rules) => setLockRule(rules.some((r) => r.enabled)));
      void getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null).then(setScroll);
      if (!useSiteGuard.getState().loaded) void useSiteGuard.getState().load();
      void syncNativeWatchLists();
    }, []),
  );

  async function toggle(s: DeepPauseSchedule) {
    if (refuseLockedSchedule(s)) return;
    await setDeepPauseScheduleEnabled(s.id, !s.enabled);
    await syncNativeWatchLists();
    await apps.reload();
  }

  const closedSites = (settings.isModuleOn('websites') ? sites.length : 0) + activeCategories(settle(guard, apps.now.getTime())).length;
  const runningIds = new Set(apps.running.map((s) => s.id));
  const title = (text: string) => <Text accessibilityRole="header" style={[t.heading, { fontSize: 18, color: c.textPrimary }]}>{text}</Text>;

  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.base, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[t.title, { flex: 1, fontSize: 30, lineHeight: 36, color: c.textPrimary }]}>{tr('Rules')}</Text>
          <HelpButton spot="blocks" />
        </View>

        <View style={styles.section}>
          {title(tr('Your apps'))}
          <GlassCard padded={false} style={styles.list}>
            {apps.rows.map((a, i) => (
              <ListRow
                key={a.pkg}
                first={i === 0}
                leading={<AppIcon packageName={a.pkg} label={a.label} size={40} />}
                title={a.label}
                detail={appLine(a, apps.running, apps.now)}
                onPress={() => (a.paused ? router.push({ pathname: '/settings/app', params: { pkg: a.pkg } }) : requirePremium('apps'))}
              />
            ))}
            <ListRow first={apps.rows.length === 0} icon="plus" iconColor={c.accent} title={tr('Add or remove apps')} onPress={() => router.push('/settings/apps')} />
          </GlassCard>
        </View>

        <View style={styles.section}>
          {title(tr('Closed at set times'))}
          {apps.schedules.length > 0 || FEATURES.hard ? (
            <GlassCard padded={false} style={styles.list}>
              {apps.schedules.map((s, i) => (
                <ListRow
                  key={s.id}
                  first={i === 0}
                  icon={s.unbreakable && apps.entitled ? 'lock' : 'moon'}
                  iconColor={BLUE}
                  title={s.label}
                  detail={
                    s.enabled && !runningIds.has(s.id)
                      ? tr('Resting · needs Premium')
                      : `${formatHours(s.fromHour, s.toHour)} · ${daysLabel(s.days)}`
                  }
                  onPress={() => router.push({ pathname: '/settings/block-editor', params: { id: s.id } })}
                  switchOn={{ value: s.enabled, onChange: () => void toggle(s) }}
                />
              ))}
              {FEATURES.hard ? (
                <ListRow
                  first={apps.schedules.length === 0}
                  icon="lock"
                  iconColor={VIOLET}
                  title={tr('Locked by itself')}
                  detail={lockRule ? tr('On · you can’t stop it early') : tr('Like after {time}, or past your limit', { time: formatHour(23) })}
                  onPress={() => (requirePremium('strict') ? router.push('/settings/hard-block') : undefined)}
                />
              ) : null}
            </GlassCard>
          ) : (
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('Pick a moment, and your apps close by themselves.')}</Text>
          )}
          <View style={styles.pills}>
            {TEMPLATE_ORDER.filter((key) => !apps.schedules.some((s) => s.label === SCHEDULE_TEMPLATES[key].label)).slice(0, 3).map((key) => (
              <SelectPill key={key} label={`+ ${SCHEDULE_TEMPLATES[key].label}`} selected={false} onPress={() => router.push({ pathname: '/settings/block-editor', params: { template: key } })} />
            ))}
            <SelectPill label={`+ ${tr('Own time')}`} selected={false} onPress={() => router.push('/settings/block-editor')} />
          </View>
        </View>

        <View style={styles.section}>
          {title(tr('For all your apps'))}
          <GlassCard padded={false} style={styles.list}>
            <ListRow
              first
              icon="shield"
              iconColor={VIOLET}
              title={tr('When you open an app')}
              detail={tr('Pause · {style}', { style: FIRMNESS_META[settings.firmness.scroll].label })}
              onPress={() => router.push('/settings/modules')}
            />
            {FEATURES.doomscroll ? (
              <ListRow
                icon="wave"
                iconColor={GREEN}
                title={tr('When you keep scrolling')}
                detail={
                  settings.isModuleOn('doomscroll')
                    ? tr('Scroll limit · after {minutes} minutes', { minutes: effectiveSettings(scroll).afterMin })
                    : tr('Scroll limit · off')
                }
                onPress={() => router.push('/settings/doomscroll')}
              />
            ) : null}
            <ListRow
              icon="globe"
              iconColor={BLUE}
              title={tr('Websites')}
              detail={closedSites > 0 ? trCount(closedSites, 'Site block · {n} closed', 'Site block · {n} closed') : tr('Site block · off')}
              onPress={() => router.push('/settings/sites')}
            />
          </GlassCard>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  section: { gap: space.md },
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
