import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { APP_WORDS } from '@/config/brand';
import { space, useTheme } from '@/theme';
import { day as DAY } from '@/theme/colors';
import { tr } from '@/i18n';

import GooglePlayBadge from './GooglePlayBadge';
import Logo from './Logo';

/** The top and bottom of every shared image (the week report). Always by day. */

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

/** The line we stand for, and Google's official Play badge. Only on the shared image. */
export function ShareFooter() {
  const { t } = useTheme();
  return (
    <View style={styles.footer}>
      <View style={{ flex: 1 }}>
        <Text style={[t.heading, { fontSize: 16, lineHeight: 20, color: DAY.textPrimary }]}>{tr('Less scrolling.')}</Text>
        <Text style={[t.heading, { fontSize: 16, lineHeight: 20, color: DAY.link }]}>{tr('More living.')}</Text>
      </View>
      {/* Clear space of a quarter of the badge height on every side (Google's badge guidelines). */}
      <View style={{ padding: BADGE_HEIGHT / 4, paddingRight: 0 }}>
        <GooglePlayBadge height={BADGE_HEIGHT} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 2, borderTopColor: DAY.hairline },
  shareHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
