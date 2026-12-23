import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, GlassCard, PrimaryButton, SettingsScreen, useOnShow } from '@/components';
import { tr } from '@/i18n';
import { phoneRegion } from '@/i18n/detect';
import { mayShareMinutes } from '@/lib/iphoneUsage';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';

/** Settings → Permissions on an iPhone: Screen Time, the minutes that can come with it, and notifications. */
export default function PermissionsSettings() {
  const perms = usePermissions();

  useOnShow(
    useCallback(() => {
      void usePermissions.getState().refresh();
    }, []),
  );

  async function askNotifications() {
    if (!(await setupNotifications())) await PauseLoopNative.openNotificationSettings();
    await perms.refresh();
  }

  return (
    <SettingsScreen
      help="permissions"
      backLabel={tr('Settings')}
      title={tr('Permissions')}
      subtitle={tr('What ScreenLimit needs, and what each one does for you. You can switch any of them off in your iPhone’s settings.')}
    >
      <Item title={tr('Screen Time')} body={tr('Lets your iPhone put the pause, your limits and your blocks in front of your apps.')} on={perms.accessibility}>
        {perms.accessibility ? null : (
          <PrimaryButton label={tr('Allow Screen Time')} onPress={() => void PauseLoopNative.openAccessibilitySettings()} />
        )}
      </Item>

      <Item
        title={tr('Your minutes')}
        body={tr('Shows your real screen time. Apple only shares it with apps in the EU, and only when you say yes to that too.')}
        on={perms.usageStats}
      >
        {perms.accessibility && !perms.usageStats && mayShareMinutes(phoneRegion()) ? (
          <PrimaryButton label={tr('Show my minutes')} onPress={() => void PauseLoopNative.openUsageAccessSettings()} />
        ) : null}
      </Item>

      <Item title={tr('Notifications')} body={tr('Your check-ins, nudges and the weekly report.')} on={perms.notifications}>
        {perms.notifications ? null : <PrimaryButton label={tr('Allow notifications')} onPress={() => void askNotifications()} />}
      </Item>
    </SettingsScreen>
  );
}

function Item({ title, body, on, children }: { title: string; body: string; on: boolean; children?: React.ReactNode }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={styles.card}>
      <View style={styles.head}>
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{title}</Text>
        <Chip label={on ? tr('On') : tr('Off')} tone={on ? 'tint' : 'warning'} />
      </View>
      <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>{body}</Text>
      {children}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, borderRadius: 22 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
