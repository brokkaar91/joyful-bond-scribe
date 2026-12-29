import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { APP_WORDS } from '@/config/brand';
import { APP_DOWNLOAD_URL } from '@/config/contact';
import { space, useTheme } from '@/theme';
import { day as DAY } from '@/theme/colors';
import { tr } from '@/i18n';

import GooglePlayBadge from './GooglePlayBadge';
import Logo from './Logo';

/** The top and bottom of every shared image (your week, your race). Always by day. */

const BADGE_HEIGHT = 40;

/** Our logo and name, big, and the week it is about. */
export function ShareHeader({ range }: { range: string }) {
  const { t } = useTheme();
  return (
    <View style={styles.shareHead}>
      <Logo height={46} />
      <View style={{ flex: 1 }}>
        <Text style={[t.display, { fontSize: 23, lineHeight: 28, color: DAY.textPrimary }]}>
          {APP_WORDS[0]} <Text style={{ color: DAY.link }}>{APP_WORDS[1]}</Text>
        </Text>
        <Text style={[t.caption, { color: DAY.textSecondary }]}>{range}</Text>
      </View>
    </View>
  );
}

/** The line we stand for, and Google's official Play badge once the app is there. Only on a shared image. */
export function ShareFooter() {
  const { t } = useTheme();
  return (
    <View style={styles.footer}>
      <Text style={[t.heading, { flex: 1, fontSize: 20, lineHeight: 26, color: DAY.link }]}>{tr('Slow wins.')}</Text>
      {/* Clear space of a quarter of the badge height on every side (Google's badge guidelines). */}
      {APP_DOWNLOAD_URL ? <View style={{ padding: BADGE_HEIGHT / 4, paddingRight: 0 }}><GooglePlayBadge height={BADGE_HEIGHT} /></View> : <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: DAY.textSecondary }]}>{tr('Go turtle mode')}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 2, borderTopColor: DAY.hairline },
  shareHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
