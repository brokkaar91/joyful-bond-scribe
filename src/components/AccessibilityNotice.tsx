import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { tr } from '@/i18n';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';
import { PrimaryButton } from './Buttons';
import GlassCard from './GlassCard';
import Icon from './Icon';

/** True when the Accessibility Service is not running, so screen-reading features cannot work. */
export function useNeedsAccessibility(): boolean {
  return usePermissions((s) => s.nativeAvailable && s.checked && !(s.accessibility && s.serviceHealthy));
}

/**
 * Website blocking and AI sites can only see which address is open through the Accessibility Service; usage access cannot.
 * Without it they would do nothing without saying so.
 */
export default function AccessibilityNotice({ feature }: { feature: string }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={[styles.card, { backgroundColor: c.amberTint, borderColor: c.amberBorder }]}>
      <View style={styles.row}>
        <Icon name="alert" size={22} color={c.amber} />
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>
          {tr('{feature} needs “See which app opens”', { feature })}
        </Text>
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
        {tr('Without it, Turtle Mode cannot see which screen or address is open, so this does nothing yet.')}
      </Text>
      <PrimaryButton label={tr('Switch it on')} onPress={() => router.push('/settings/permissions')} />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});

/**
 * Nudges, the weekly report and the trial's reminder all come
 * as notifications. With notifications off they would silently never arrive.
 * `text` names the one that matters on this screen.
 */
export function NotificationsNotice({ text }: { text?: string }) {
  const { c, t } = useTheme();
  const off = usePermissions((s) => s.nativeAvailable && s.checked && !s.notifications);
  if (!off) return null;
  return (
    <GlassCard style={[styles.card, { backgroundColor: c.amberTint, borderColor: c.amberBorder }]}>
      <View style={styles.row}>
        <Icon name="alert" size={22} color={c.amber} />
        <Text style={[t.heading, { flex: 1, color: c.textPrimary }]}>{tr('Notifications are off')}</Text>
      </View>
      <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
        {text ?? tr('Until you allow them, nudges, your weekly report and reminders cannot reach you.')}
      </Text>
      <PrimaryButton label={tr('Allow notifications')} onPress={() => router.push('/settings/permissions')} />
    </GlassCard>
  );
}
