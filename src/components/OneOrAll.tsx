import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

import AppIcon from './AppIcon';
import Icon from './Icon';

export type PremiumApp = { pkg: string; label: string; free: boolean };

/** Places for icons next to the words; with more apps the last one says "+4". */
const PLACES = 3;

/**
 * Free is one app, Premium is all of them (Geoff, 2026-12-25). Every function
 * is in both, so that one difference is all there is to see, with the person's
 * own apps.
 */
export default function OneOrAll({ apps }: { apps: PremiumApp[] }) {
  const { c, t } = useTheme();
  const free = apps.filter((a) => a.free).slice(0, 1);
  const all = apps.slice(0, apps.length > PLACES ? PLACES - 1 : PLACES);
  const more = apps.length - all.length;
  const icons = (list: PremiumApp[], extra?: string) => (
    <View style={styles.icons} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {list.map((a) => (
        <AppIcon key={a.pkg} packageName={a.pkg} label={a.label} size={40} />
      ))}
      {extra ? (
        <View style={[styles.more, { backgroundColor: c.tint }]}>
          <Text style={[t.button, { fontSize: 15, color: c.textPrimary }]}>{extra}</Text>
        </View>
      ) : null}
    </View>
  );
  return (
    <View style={{ gap: space.md }}>
      <View accessible style={[styles.card, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
        <View style={{ flex: 1 }}>
          <Text style={[t.bodyMedium, { color: c.textSecondary }]}>{tr('Free')}</Text>
          <Text style={[t.title, styles.big, { color: c.textPrimary }]}>{tr('1 app')}</Text>
        </View>
        {icons(free)}
      </View>
      <View accessible style={[styles.card, styles.premium, { borderColor: c.accent, backgroundColor: c.accentTint }]}>
        <View style={{ flex: 1 }}>
          <Text style={[t.bodyMedium, { color: c.accent }]}>Premium</Text>
          <Text style={[t.title, styles.big, { color: c.textPrimary }]}>{tr('All your apps')}</Text>
        </View>
        {/* One app chosen so far: the plus says there can be more. */}
        {icons(all, more > 0 ? `+${more}` : apps.length < 2 ? '+' : undefined)}
      </View>
      <View style={styles.both}>
        <Icon name="check" size={18} color={c.accent} strokeWidth={2.4} />
        <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('All functions are in both.')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, borderRadius: 24, borderWidth: 1, paddingHorizontal: space.base, paddingVertical: space.md },
  premium: { borderWidth: 2 },
  big: { fontSize: 24, lineHeight: 30 },
  icons: { flexDirection: 'row', gap: 6 },
  more: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  both: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
