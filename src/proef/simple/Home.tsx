import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassButton, Icon, PrimaryButton, useNeedsUsageAccess } from '@/components';
import { tr } from '@/i18n';
import { formatClock, formatMinutes } from '@/lib/format';
import { protectionStatus } from '@/lib/protection';
import type { AppNow } from '@/lib/simple';
import { durationLabel } from '@/lib/slider';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { endFocus } from '@/services/focus';
import { usePermissions } from '@/store/permissions';
import { requirePremium } from '@/store/premium';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { setSites } from '../actions';
import { LILAC } from '../ui/colors';
import Glow from '../ui/Glow';
import Ring, { MiniRing } from '../ui/Ring';
import { Group, Quiet, Row } from '../ui/Rows';
import Sheet from '../ui/Sheet';
import Toast from '../ui/Toast';
import { HeadsUpCard, useHeadsUp } from '../permissions/HeadsUp';
import { SuggestionCard, useSuggestion } from '../Suggestion';
import { useNow } from '../useNow';
import AddSheet from './AddSheet';
import AppSheet from './AppSheet';
import FocusSheet, { MomentSheet } from './FocusSheet';
import SettingsSheet from './SettingsSheet';
import WeekSheet from './WeekSheet';

type Open =
  | { kind: 'app' | 'site'; id: string }
  | { kind: 'moment'; id: string | null }
  | { kind: 'focus' | 'add' | 'week' | 'settings' };

/** Under this share of its minutes left, a row's ring turns amber. */
const LOW = 0.26;

/** Version Eenvoudig (docs/PROEF.md §3): the one screen. */
export default function SimpleHome() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const params = useLocalSearchParams<{ sheet?: string; hello?: string }>();
  const now = useNow();
  const perms = usePermissions();
  const needsUsage = useNeedsUsageAccess();

  const [open, setOpen] = useState<Open | null>(null);
  const [toast, setToast] = useState<{ text: string } | null>(null);
  const say = useCallback((text: string) => setToast({ text }), []);
  const close = useCallback(() => setOpen(null), []);
  const suggestion = useSuggestion(now, say);
  const headsUp = useHeadsUp(now, say);

  // Back from another screen ("Settings"), or fresh from the first minute.
  useEffect(() => {
    if (params.sheet === 'settings') setOpen({ kind: 'settings' });
    if (params.hello) say(tr('Done. The rest goes by itself.'));
    if (params.sheet || params.hello) router.setParams({ sheet: undefined, hello: undefined });
  }, [params.sheet, params.hello, say]);

  const { ring, rows } = now;
  const locked = ring.kind === 'locked' ? ring : null;
  const idea = locked ? null : suggestion.shown;
  const off = perms.checked && protectionStatus(perms) === 'off';
  const lines = rows.length + now.sites.length;
  // What the ring gets is what the other parts leave: four apps fit on a phone of 360 × 740.
  const rest = insets.top + insets.bottom + 52 + 44 + 44 + Math.min(4, Math.max(1, lines)) * 59 + 56 + 44;
  const size = Math.max(idea ? 120 : 150, Math.min(232, height - rest - (idea ? 130 : 0)));

  const until = locked?.until ? formatClock(new Date(locked.until)) : null;

  function sentence() {
    if (off) return <Line color={c.amber} text={tr('Your apps don’t close right now')} onPress={() => router.push('/health')} />;
    if (needsUsage) return <Line color={c.amber} text={tr('Allow usage access to see your time')} onPress={() => void PauseLoopNative.openUsageAccessSettings()} />;
    if (locked) return <Line color={LILAC} text={locked.why === 'focus' ? tr('Your apps are closed') : tr('{moment}. Your apps are closed', { moment: locked.label })} />;
    if (ring.kind === 'empty') return null;
    const back = now.back;
    if (!back || back.days === 0 || now.before <= 0) return <Line color={c.textSecondary} text={tr('From tomorrow you see your time back here')} onPress={() => setOpen({ kind: 'week' })} />;
    if (back.totalMinutes === 0) return <Line color={c.textSecondary} text={tr('See your week')} onPress={() => setOpen({ kind: 'week' })} />;
    return <Line color={c.accent} text={tr('{time} back this week', { time: durationLabel(back.totalMinutes) })} onPress={() => setOpen({ kind: 'week' })} />;
  }

  function theRing() {
    // Without usage access there is no number to show, so there is none.
    if (needsUsage && !locked) {
      return (
        <Ring size={size} share={0} tone="calm">
          <Icon name="eye" size={44} color={c.textMuted} />
        </Ring>
      );
    }
    switch (ring.kind) {
      case 'locked':
        return <Ring size={size} share={1} tone="violet" value={until ?? tr('Closed')} caption={until ? tr('then they open again') : tr('all day, every day')} />;
      case 'left':
        return <Ring size={size} share={ring.share} tone="mint" value={durationLabel(ring.minutes)} caption={tr('left')} />;
      case 'up':
        return <Ring size={size} share={1} tone="amber" value={tr('Used up')} caption={tr('Tomorrow you start again')} />;
      case 'used':
        return <Ring size={size} share={0} tone="calm" value={durationLabel(ring.minutes)} caption={tr('used today')} />;
      default:
        return (
          <Ring size={size} share={0} tone="calm">
            <Icon name="shield" size={48} color={c.textMuted} />
          </Ring>
        );
    }
  }

  async function stop() {
    if (!now.focus) return;
    await endFocus(now.focus);
    await now.reload();
    say(tr('Your apps are open again.'));
  }

  function button() {
    if (rows.length === 0) return <PrimaryButton label={tr('Choose an app')} onPress={() => setOpen({ kind: 'add' })} />;
    if (!locked) return <PrimaryButton label="Focus" onPress={() => setOpen({ kind: 'focus' })} />;
    if (now.focus && !now.focus.unbreakable) return <GlassButton label={tr('Stop Focus')} onPress={() => void stop()} />;
    // A strict Focus, or a moment: nothing to stop here, but the moments are one tap away.
    return <GlassButton label={until ? tr('Stops by itself at {time}', { time: until }) : tr('Your moments')} onPress={() => setOpen({ kind: 'focus' })} />;
  }

  function showExample() {
    close();
    suggestion.example();
  }

  const app = open?.kind === 'app' ? rows.find((r) => r.packageName === open.id) : undefined;

  return (
    <Glow violet={locked !== null}>
      <View style={styles.fill} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={open !== null}>
        <ScrollView style={styles.fill} contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xs }]}>
          <View style={styles.top}>
            <Text accessibilityRole="header" numberOfLines={1} style={[t.display, { flex: 1, color: c.textPrimary }]}>
              {locked ? (locked.why === 'focus' ? 'Focus' : locked.label) : tr('Today')}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Settings')} onPress={() => setOpen({ kind: 'settings' })} style={styles.icon}>
              <Icon name="gear" size={25} color={c.textPrimary} />
            </Pressable>
          </View>
          {now.ready ? (
            <>
              <View style={styles.middle}>{theRing()}</View>
              {idea ? <SuggestionCard now={now} shown={idea} onAnswer={(yes) => void suggestion.answer(yes)} /> : headsUp.shown && !locked && !off ? <HeadsUpCard onAnswer={(yes) => void headsUp.answer(yes)} /> : sentence()}
              {rows.length === 0 ? (
                <Text style={[t.body, styles.empty, { color: c.textSecondary }]}>{tr('Which app takes your time? Choose it, and ScreenLimit does the rest.')}</Text>
              ) : null}
              {lines > 0 ? (
                <>
                  <View style={styles.head}>
                    <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, color: c.textSecondary }]}>{locked || rows.length === 0 ? tr('Closed') : tr('Left per app')}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={tr('Add an app or website')} onPress={() => setOpen({ kind: 'add' })} style={styles.icon}>
                      <Icon name="plus" size={24} color={c.accent} />
                    </Pressable>
                  </View>
                  <Group>
                    {rows.map((r) => (
                      <AppRow
                        key={r.packageName}
                        app={r}
                        unknown={needsUsage}
                        onPress={() => (r.resting ? void requirePremium('apps') : setOpen({ kind: 'app', id: r.packageName }))}
                      />
                    ))}
                    {now.sites.map((s) => (
                      <Row
                        key={s}
                        title={s}
                        value={now.entitled ? tr('Closed') : tr('Rests')}
                        leading={<AppIcon packageName={s} label={s} size={37} site />}
                        {...(now.entitled ? { trailing: <Icon name="lock" size={21} color={LILAC} /> } : {})}
                        onPress={() => setOpen({ kind: 'site', id: s })}
                      />
                    ))}
                  </Group>
                </>
              ) : null}
            </>
          ) : null}
        </ScrollView>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: insets.bottom + space.base }}>{now.ready ? button() : null}</View>
      </View>

      {app ? (
        <AppSheet key={app.packageName} app={app} whenUp={now.entitled && now.whenUp.includes(app.packageName)} onClose={close} say={say} />
      ) : null}
      {open?.kind === 'site' ? (
        <Sheet
          title={open.id}
          subtitle={tr('Closed in your browser')}
          leading={<AppIcon packageName={open.id} label={open.id} size={52} site />}
          onClose={close}
        >
          <Quiet
            label={tr('Remove from ScreenLimit')}
            onPress={() => {
              const site = open.id;
              close();
              void setSites(now.sites.filter((s) => s !== site))
                .then(now.reload)
                .then(() => say(tr('{site} is open again.', { site })));
            }}
          />
        </Sheet>
      ) : null}
      {open?.kind === 'focus' ? <FocusSheet now={now} onClose={close} onMoment={(id) => setOpen({ kind: 'moment', id })} say={say} /> : null}
      {open?.kind === 'moment' ? (
        <MomentSheet now={now} id={open.id} onClose={close} onBack={() => setOpen({ kind: 'focus' })} say={say} />
      ) : null}
      {open?.kind === 'add' ? <AddSheet now={now} onClose={close} onAdded={(id) => setOpen({ kind: 'app', id })} say={say} /> : null}
      {open?.kind === 'week' ? <WeekSheet now={now} onClose={close} /> : null}
      {open?.kind === 'settings' ? <SettingsSheet onClose={close} onSuggestion={showExample} /> : null}
      <Toast say={toast} bottom={insets.bottom + 88} onGone={() => setToast(null)} />
    </Glow>
  );
}

/** The one sentence under the ring; with an arrow when it opens something. */
function Line({ text, color, onPress }: { text: string; color: string; onPress?: () => void }) {
  const { t } = useTheme();
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      onPress={onPress}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={[t.heading, { flexShrink: 1, textAlign: 'center', color }]}>{text}</Text>
      {onPress ? <Icon name="chev" size={16} color={color} strokeWidth={2.4} /> : null}
    </Pressable>
  );
}

function AppRow({ app, unknown, onPress }: { app: AppNow; unknown: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const icon = (dim: boolean) => (
    <View style={{ opacity: dim ? 0.4 : 1 }}>
      <AppIcon packageName={app.packageName} label={app.label} size={37} />
    </View>
  );
  if (app.resting) return <Row title={app.label} detail={tr('Rests. Free covers 3 apps')} leading={icon(true)} onPress={onPress} />;
  if (app.closed) {
    const until = app.closed.why === 'not-today' && app.closed.until ? tr('until {time}', { time: formatClock(new Date(app.closed.until)) }) : tr('Closed');
    return <Row title={app.label} value={until} leading={icon(true)} trailing={<Icon name="lock" size={21} color={LILAC} />} onPress={onPress} />;
  }
  if (app.leftMin === null) return <Row title={app.label} value={tr('Always open')} leading={icon(false)} trailing={<View style={styles.mini} />} onPress={onPress} />;
  if (unknown) return <Row title={app.label} value={tr('{time} a day', { time: formatMinutes(app.grant as number) })} leading={icon(false)} onPress={onPress} />;
  const up = app.leftMin === 0;
  return (
    <Row
      title={app.label}
      value={up ? tr('Used up') : formatMinutes(app.leftMin)}
      {...(up ? { valueColor: c.amber } : {})}
      leading={icon(false)}
      trailing={<MiniRing share={up ? 1 : app.leftShare} low={up || app.leftShare < LOW} />}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingBottom: space.xs },
  top: { minHeight: 52, flexDirection: 'row', alignItems: 'center' },
  icon: { width: MIN_TOUCH, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  middle: { alignItems: 'center' },
  line: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  empty: { textAlign: 'center', paddingHorizontal: space.md, paddingTop: space.sm },
  mini: { width: 24 },
});
