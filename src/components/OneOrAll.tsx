import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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
 * own apps. The two cards are the choice itself: people tapped Free and
 * nothing happened (Geoff, 2026-12-25).
 */
export default function OneOrAll({ apps, free: chosen, onChoose }: { apps: PremiumApp[]; free: boolean; onChoose: (free: boolean) => void }) {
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
  const look = (on: boolean) => ({ borderColor: on ? c.ink : c.glassBorder, backgroundColor: on ? c.accentTint : c.glass });
  const name = (label: string, on: boolean) => (
    <View style={styles.name}>
      <Text style={[t.bodyMedium, { color: on ? c.link : c.textSecondary }]}>{label}</Text>
      {on ? <Icon name="check" size={16} color={c.link} strokeWidth={3} /> : null}
    </View>
  );
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space.md }}>
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: chosen }} accessibilityLabel={`${tr('Free')}, ${tr('1 app')}`} onPress={() => onChoose(true)} style={[styles.card, look(chosen)]}>
        <View style={{ flex: 1 }}>
          {name(tr('Free'), chosen)}
          <Text style={[t.title, styles.big, { color: c.textPrimary }]}>{tr('1 app')}</Text>
        </View>
        {icons(free)}
      </Pressable>
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: !chosen }} accessibilityLabel={`Premium, ${tr('All your apps')}`} onPress={() => onChoose(false)} style={[styles.card, look(!chosen)]}>
        <View style={{ flex: 1 }}>
          {name('Premium', !chosen)}
          <Text style={[t.title, styles.big, { color: c.textPrimary }]}>{tr('All your apps')}</Text>
        </View>
        {/* One app chosen so far: the plus says there can be more. */}
        {icons(all, more > 0 ? `+${more}` : apps.length < 2 ? '+' : undefined)}
      </Pressable>
      <View style={styles.both}>
        <Icon name="check" size={18} color={c.link} strokeWidth={3} />
        <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('Everything else is in both: every rule, the race and all prizes.')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.md, borderRadius: 24, borderWidth: 2, borderBottomWidth: 5, paddingHorizontal: space.base, paddingVertical: space.md },
  name: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  big: { fontSize: 24, lineHeight: 30 },
  icons: { flexDirection: 'row', gap: 6 },
  more: { width: 40, height: 40, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  both: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
