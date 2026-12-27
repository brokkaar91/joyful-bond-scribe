import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { getSetting, pausedBefore, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { appName } from '@/lib/appName';
import { timeToAskNotifications } from '@/lib/askNotifications';
import { formatClock } from '@/lib/format';
import { activeApps } from '@/lib/premium';
import { allowNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import BottomSheet from './BottomSheet';
import { PrimaryButton, TextButton } from './Buttons';
import useOnShow from './useOnShow';

const KEY = 'notificationsAsked';
/** Today first shows itself; then the question comes up over it. */
const SETTLE_MS = 900;

/**
 * Notifications, asked at the moment they make sense (src/lib/askNotifications.ts):
 * on Today, once, after the first pause. It shows what people get to see: the
 * minutes next to the clock, in their own app. "Allow" brings up Android's own small question.
 */
export default function NotificationsSheet() {
  const allowed = usePermissions((s) => s.notifications);
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const look = useCallback(async () => {
    const { checked, notifications } = usePermissions.getState();
    if (notifications) return;
    const [asked, paused] = await Promise.all([getSetting<boolean>(KEY, false), pausedBefore()]);
    const { onboardingDone } = useSettings.getState();
    if (timer.current && timeToAskNotifications({ checked, allowed: notifications, onboardingDone, paused, asked })) setOpen(true);
  }, []);

  // Also when someone comes back from the app that was paused: Today was in view all along.
  useOnShow(
    useCallback(() => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void look().catch(() => undefined), SETTLE_MS);
    }, [look]),
  );
  const leave = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
  }, []);

  // Switched on somewhere else in the meantime: nothing left to ask.
  useEffect(() => {
    if (allowed) setOpen(false);
  }, [allowed]);

  async function answer(yes: boolean) {
    if (busy.current) return;
    busy.current = true;
    setOpen(false);
    await setSetting(KEY, true).catch(() => undefined);
    if (yes) await allowNotifications().catch(() => undefined);
    busy.current = false;
  }

  return <NotificationsQuestion visible={open} onYes={() => void answer(true)} onNo={() => void answer(false)} onLeave={leave} />;
}

function NotificationsQuestion({ visible, onYes, onNo, onLeave }: { visible: boolean; onYes: () => void; onNo: () => void; onLeave?: () => void }) {
  const { c, t } = useTheme();
  return (
    <BottomSheet
      visible={visible}
      onClose={onNo}
      onLeave={onLeave}
      footer={
        <>
          <PrimaryButton label={tr('Allow notifications')} onPress={onYes} />
          <TextButton label={tr('Not now')} onPress={onNo} />
        </>
      }
    >
      <ClockExample />
      <View style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('See how long you have left?')}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>
          {tr('While you are in an app, your minutes stand next to the clock. You also get a message just before your shield is back, when your week is ready, and if Android switches ScreenLimit off.')}
        </Text>
      </View>
    </BottomSheet>
  );
}

/** The top of their phone in one of their own apps, with the minutes next to the clock (TurnClock.kt), as their Android shows it. */
function ClockExample() {
  const { c, t } = useTheme();
  const { baseline, freeApp } = useSettings();
  const entitled = usePremium((s) => s.entitled);
  const apps = useUsage((s) => s.apps);
  const usual = baseline?.perAppDailyMinutes ?? {};
  const active = activeApps(apps, entitled, usual, freeApp);
  const first = apps
    .filter((a) => active.has(a.package) && a.category !== 'ai')
    .sort((a, b) => (usual[b.package] ?? 0) - (usual[a.package] ?? 0))[0];
  const app = first ? appName(first.package, first.label) : 'Instagram';
  const chip = Platform.OS !== 'android' || Number(Platform.Version) >= 36;
  const time = formatClock(new Date());
  return (
    <View accessible accessibilityLabel={tr('In {app}, {n} minutes left next to the clock', { app, n: 8 })} style={[styles.phone, { borderColor: c.glassBorder }]}>
      <View style={styles.bar}>
        <Text style={[t.bodyMedium, { fontSize: 16, lineHeight: 22, color: c.textPrimary }]}>{time}</Text>
        <View style={[styles.minutes, chip && { backgroundColor: c.violetButton }]}>
          <Text style={[t.button, { fontSize: 16, lineHeight: 22, color: '#FFFFFF' }]}>{chip ? tr('{m} min', { m: 8 }) : '8'}</Text>
        </View>
        {/* A lone "8" says little to who sees it for the first time. */}
        <Text numberOfLines={1} style={[t.caption, { flex: 1, fontSize: 14, color: c.violetText }]}>{`←  ${tr('{n} minutes left', { n: 8 })}`}</Text>
        <View style={[styles.battery, { borderColor: c.textSecondary }]}>
          <View style={{ flex: 1, borderRadius: 2, backgroundColor: c.textSecondary }} />
        </View>
      </View>
      <View style={styles.app}>
        <AppIcon packageName={first?.package ?? 'com.instagram.android'} label={app} size={34} />
        <Text numberOfLines={1} style={[t.heading, { flex: 1, color: c.textPrimary }]}>{app}</Text>
      </View>
      <View style={[styles.line, { backgroundColor: c.track }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  phone: { borderWidth: 1, borderBottomWidth: 0, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 18, paddingTop: 12, gap: space.md, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.05)' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  minutes: { borderRadius: 12, paddingHorizontal: 9 },
  battery: { width: 24, height: 13, borderWidth: 1.5, borderRadius: 4, padding: 1.5 },
  app: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { height: 54, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
});
