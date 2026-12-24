import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { getSetting, pausedBefore, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { appName } from '@/lib/appName';
import { timeToAskNotifications } from '@/lib/askNotifications';
import { formatMinutes } from '@/lib/format';
import { activeApps } from '@/lib/premium';
import { allowNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

import BottomSheet from './BottomSheet';
import { PrimaryButton, TextButton } from './Buttons';
import Logo from './Logo';

const KEY = 'notificationsAsked';
/** Today first shows itself; then the question comes up over it. */
const SETTLE_MS = 900;

/**
 * Notifications, asked at the moment they make sense (src/lib/askNotifications.ts):
 * on Today, once, after the first pause. It shows the very message people would
 * get, about their own app. "Allow" brings up Android's own small question.
 */
export default function NotificationsSheet() {
  const checked = usePermissions((s) => s.checked);
  const allowed = usePermissions((s) => s.notifications);
  const onboardingDone = useSettings((s) => s.onboardingDone);
  const [open, setOpen] = useState(false);
  const busy = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (!checked || allowed || !onboardingDone) return;
      let left = false;
      const timer = setTimeout(() => {
        void Promise.all([getSetting<boolean>(KEY, false), pausedBefore()])
          .then(([asked, paused]) => {
            if (!left && timeToAskNotifications({ checked, allowed, onboardingDone, paused, asked })) setOpen(true);
          })
          .catch(() => undefined);
      }, SETTLE_MS);
      return () => {
        left = true;
        clearTimeout(timer);
      };
    }, [checked, allowed, onboardingDone]),
  );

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

  return <NotificationsQuestion visible={open} onYes={() => void answer(true)} onNo={() => void answer(false)} />;
}

/** The sheet itself, apart, so a preview can show it. */
export function NotificationsQuestion({ visible, onYes, onNo }: { visible: boolean; onYes: () => void; onNo: () => void }) {
  const { c, t } = useTheme();
  return (
    <BottomSheet
      visible={visible}
      onClose={onNo}
      footer={
        <>
          <PrimaryButton label={tr('Allow notifications')} onPress={onYes} />
          <TextButton label={tr('Not now')} onPress={onNo} />
        </>
      }
    >
      <Example />
      <View style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('Want a heads-up in time?')}</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>
          {tr('When your time is almost up, when your week is ready, and if Android switches ScreenLimit off. At most three nudges a day, and none at night.')}
        </Text>
      </View>
    </BottomSheet>
  );
}

/** The real nudge at 80% of a limit (src/services/nudges.ts), with the person's own app and minutes. */
function Example() {
  const { c, t } = useTheme();
  const { appTimers, baseline, freeApp } = useSettings();
  const entitled = usePremium((s) => s.entitled);
  const apps = useUsage((s) => s.apps);
  const usual = baseline?.perAppDailyMinutes ?? {};
  const paused = activeApps(apps, entitled, usual, freeApp);
  const first = apps
    .filter((a) => paused.has(a.package) && (appTimers[a.package] ?? 0) > 0)
    .sort((a, b) => (usual[b.package] ?? 0) - (usual[a.package] ?? 0))[0];
  const limit = first ? appTimers[first.package]! : 30;
  const title = tr('{used} of your {budget} on {app} today.', {
    used: formatMinutes(Math.round(limit * 0.8)),
    budget: formatMinutes(limit),
    app: first ? appName(first.package, first.label) : 'Instagram',
  });
  return (
    <View accessible accessibilityLabel={title} style={[styles.note, { borderColor: c.glassBorder }]}>
      <View style={styles.icon}>
        <Logo height={24} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.caption, { fontSize: 12, color: c.textMuted }]}>{`ScreenLimit · ${tr('just now')}`}</Text>
        <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{title}</Text>
        <Text style={[t.body, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{tr('Still what you came for? Fine if it is.')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { flexDirection: 'row', gap: space.md, padding: 14, borderRadius: 22, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.08)' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(168,85,247,0.22)' },
});
