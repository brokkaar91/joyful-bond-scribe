import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import {
  AccessibilityFacts,
  Chip,
  ConsentCheck,
  GlassCard,
  PrimaryButton,
  RestrictedSettingsHelp,
  SettingsScreen,
  TextButton,
  useOnShow,
} from '@/components';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { openAccessibilityWithConsent } from '@/services/accessibility';
import { allowNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';

/**
 * Settings → Permissions: every permission, whether it is on, what it is for,
 * and one tap to fix it. It used to send people back into onboarding, which
 * then carried on into setup again.
 */
export default function PermissionsSettings() {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const [consent, setConsent] = useState(false);
  // From "Turn back on": the explanation is open right away.
  const params = useLocalSearchParams<{ explain?: string }>();
  const [showFacts, setShowFacts] = useState(params.explain === '1');

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  const accessibilityOn = perms.accessibility && perms.serviceHealthy;

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Permissions')}
      subtitle={tr('What ScreenLimit needs, and what each one does for you. You can switch any of them off in Android’s settings.')}
    >
      {!perms.nativeAvailable ? (
        <Text style={[t.body, { color: c.textSecondary }]}>
          {tr('This build has no native module, so detection is unavailable. Run a development build on a real Android phone.')}
        </Text>
      ) : null}

      <Item
        title={tr('Notice which app you open')}
        body={tr('Lets your shield come up the moment you open an app.')}
        on={accessibilityOn}
      >
        {accessibilityOn ? null : showFacts ? (
          <View style={styles.inner}>
            <AccessibilityFacts />
            <ConsentCheck checked={consent} onChange={setConsent} />
            <PrimaryButton
              label={consent ? tr('Open settings') : tr('Tick the box first')}
              disabled={!consent}
              onPress={() => void openAccessibilityWithConsent()}
            />
            <RestrictedSettingsHelp />
          </View>
        ) : (
          <PrimaryButton label={tr('Switch on')} onPress={() => setShowFacts(true)} />
        )}
      </Item>

      <Item
        title={tr('Usage access')}
        body={tr('Shows your real screen time, and is the backup when the first one is off.')}
        on={perms.usageStats}
      >
        {perms.usageStats ? null : (
          <PrimaryButton label={tr('Allow usage access')} onPress={() => void PauseLoopNative.openUsageAccessSettings()} />
        )}
      </Item>

      <Item
        title={tr('Show on top of other apps')}
        body={
          accessibilityOn
            ? tr('Only for the backup. With the first one on, your shield comes up without it.')
            : tr('For the backup: without the first one, your shield can only come up with this on.')
        }
        on={perms.overlay}
        optional={accessibilityOn}
      >
        {perms.overlay ? null : accessibilityOn ? (
          <TextButton label={tr('Switch it on anyway, so the backup is ready')} onPress={() => void PauseLoopNative.openOverlaySettings()} />
        ) : (
          <PrimaryButton label={tr('Allow showing on top')} onPress={() => void PauseLoopNative.openOverlaySettings()} />
        )}
      </Item>

      <Item
        title={tr('Notifications')}
        body={tr('“1 more minute” before your shield is back, your weekly report, and a heads-up if Android switches ScreenLimit off.')}
        on={perms.notifications}
      >
        {perms.notifications ? null : (
          <PrimaryButton
            label={tr('Allow notifications')}
            onPress={() => void allowNotifications().catch(() => undefined)}
          />
        )}
      </Item>

      <TextButton label={tr('Keep ScreenLimit running')} onPress={() => router.push('/settings/oem')} />
    </SettingsScreen>
  );
}

/** `optional`: off is fine, ScreenLimit works without it. */
function Item({ title, body, on, optional = false, children }: { title: string; body: string; on: boolean; optional?: boolean; children?: React.ReactNode }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={styles.card}>
      <View style={styles.head}>
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{title}</Text>
        <Chip label={on ? tr('On') : optional ? tr('Not needed') : tr('Off')} tone={on ? 'tint' : optional ? 'neutral' : 'warning'} />
      </View>
      <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>{body}</Text>
      {children}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 22 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  inner: { gap: space.md },
});
