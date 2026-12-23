import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { WEBSITE } from '@/config/contact';
import { IPHONE } from '@/config/phone';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import GooglePlayBadge from './GooglePlayBadge';
import Logo, { LIMIT_PURPLE } from './Logo';

/** The top and bottom of every shared image (the week report). */

const WHITE = '#F3F6FF';
const SOFT = 'rgba(243,246,255,0.72)';
const BADGE_HEIGHT = 40;

/** The top of every shared image: our logo and name, big, and the week it is about. */
export function ShareHeader({ range }: { range: string }) {
  const { t } = useTheme();
  return (
    <View style={styles.shareHead}>
      <Logo height={30} />
      <View style={{ flex: 1 }}>
        <Text style={[t.display, { fontSize: 22, lineHeight: 26, color: WHITE }]}>
          Screen<Text style={{ color: LIMIT_PURPLE }}>Limit</Text>
        </Text>
        <Text style={[t.caption, { color: SOFT }]}>{range}</Text>
      </View>
    </View>
  );
}

/**
 * The bottom of every shared image: the line we stand for, and Google's
 * official Play badge with our address under it. Only on the shared image.
 */
export function ShareFooter() {
  const { t } = useTheme();
  return (
    <View style={styles.footer}>
      <View style={{ flex: 1 }}>
        <Text style={[t.bodyMedium, { fontSize: 13, lineHeight: 17, color: WHITE }]}>{tr('Less scrolling.')}</Text>
        <Text style={[t.bodyMedium, { fontSize: 13, lineHeight: 17, color: LIMIT_PURPLE }]}>{tr('More living.')}</Text>
      </View>
      {/* Clear space of a quarter of the badge height on every side (Google's badge guidelines). */}
      <View style={{ alignItems: 'center', gap: BADGE_HEIGHT / 4, paddingLeft: BADGE_HEIGHT / 4 }}>
        {IPHONE ? null : <GooglePlayBadge height={BADGE_HEIGHT} />}
        <Text style={[t.caption, { fontSize: 11, lineHeight: 13, color: SOFT }]}>{WEBSITE.replace(/^https?:\/\//, '')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' },
  shareHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: space.sm },
});
