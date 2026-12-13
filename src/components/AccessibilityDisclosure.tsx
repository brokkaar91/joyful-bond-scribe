import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/i18n';
import { FEATURES } from '@/config/features';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import GlassCard from './GlassCard';
import Icon, { type IconName } from './Icon';

/**
 * The Google Play prominent disclosure for the AccessibilityService, shared by
 * onboarding and Settings → Permissions: it is shown, with a consent tick,
 * every time before we send someone to switch the service on.
 *
 * This wording is a Play requirement AND a promise. Window content is only read
 * when the user switches on Feed filter, Browser AI or blocks a website, and
 * then only for those apps' packages (CLAUDE.md rule 2).
 */
const ROWS = [
  {
    icon: 'eye' as IconName,
    get label() { return tr('WHAT SCREENLIMIT SEES'); },
    get body() { return tr('Which app you open, and when. In the apps you pick, also how far you scroll (the distance, not what is on screen), for the Doomscroll limit.'); },
  },
  {
    icon: 'filter' as IconName,
    get label() { return tr('ONLY IF YOU SWITCH IT ON'); },
    get body() {
      if (!FEATURES.feed) {
        return FEATURES.browserAi
          ? tr('Websites you block (your own list, or gambling and adult sites) and AI sites: only the address in your browser, never the page.')
          : tr('Websites you block (your own list, or gambling and adult sites): only the address in your browser, never the page.');
      }
      return FEATURES.browserAi
        ? tr('Feed filter: whether Reels, Shorts or a feed is on screen in the apps you pick. Websites you block (your own list, or gambling and adult sites) and AI sites: only the address in your browser, never the page.')
        : tr('Feed filter: whether Reels, Shorts or a feed is on screen in the apps you pick. Websites you block (your own list, or gambling and adult sites): only the address in your browser, never the page.');
    },
  },
  {
    icon: 'lock' as IconName,
    get label() { return tr('WHAT SCREENLIMIT NEVER DOES'); },
    get body() { return tr('Read your messages or what you type, tap or type for you, or send anything anywhere. The only thing it may put on screen is the pause, and a dimming layer after a long scroll if you want one.'); },
  },
  {
    icon: 'bulb' as IconName,
    get label() { return tr('WHY'); },
    get body() { return tr('Only to step in at the right moment, the way you set it up.'); },
  },
  {
    icon: 'shield' as IconName,
    get label() { return tr('WHERE IT STAYS'); },
    get body() { return tr('Only on your phone. Nothing is shared or sold.'); },
  },
];

/** `compact`: smaller type, for the onboarding sheet, so it fits with the tick box (Geoff, 2026-10-13). */
export function AccessibilityFacts({ compact = false }: { compact?: boolean }) {
  const { c, t } = useTheme();
  return (
    <GlassCard padded={false} style={styles.list}>
      {ROWS.map((r, i) => (
        <View key={r.label} style={[styles.row, compact && styles.rowCompact, i > 0 && { borderTopWidth: 1, borderTopColor: c.hairline }]}>
          <View style={[styles.tile, compact && styles.tileCompact, { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
            <Icon name={r.icon} size={compact ? 16 : 20} color={c.link} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.label, { fontSize: 11, color: c.textSecondary }]}>{r.label}</Text>
            <Text style={[t.body, compact ? { fontSize: 13, lineHeight: 18 } : { fontSize: 15, lineHeight: 21 }, { color: c.textPrimary }]}>{r.body}</Text>
          </View>
        </View>
      ))}
    </GlassCard>
  );
}

export function ConsentCheck({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  const { c, t } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={tr('I understand, and I allow ScreenLimit to use the Accessibility Service.')}
      onPress={() => onChange(!checked)}
      style={styles.consent}
    >
      <View
        style={[
          styles.box,
          { backgroundColor: checked ? c.accent : 'transparent', borderColor: checked ? c.accent : c.textMuted },
        ]}
      >
        {checked ? <Icon name="check" size={18} color={c.textOnAccent} strokeWidth={2.6} /> : null}
      </View>
      <Text style={[t.body, styles.consentText, { color: c.textPrimary }]}>
        {tr('I understand, and I allow ScreenLimit to use the Accessibility Service.')}
      </Text>
    </Pressable>
  );
}

/**
 * Android 13+ greys out the Accessibility switch for apps installed outside a
 * store ("Controlled by Restricted Setting"). Test builds hit this; this says
 * how to allow it, and opens the page where it is done.
 */
export function RestrictedSettingsHelp() {
  const { c, t } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.help}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={styles.helpToggle}
      >
        <Icon name="alert" size={16} color={c.link} />
        <Text style={[t.button, { flex: 1, fontSize: 14, color: c.link }]}>
          {tr('Is ScreenLimit grayed out in the list?')}
        </Text>
      </Pressable>
      {open ? (
        <View style={{ gap: space.sm }}>
          <Text style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
            {tr('Android blocks this switch for apps that were not installed from a store. Open ScreenLimit’s app info, tap ⋮ at the top right, choose “Allow restricted settings”, then switch ScreenLimit on again.')}
          </Text>
          <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.helpToggle}>
            <Text style={[t.button, { fontSize: 14, color: c.link }]}>{tr('Open app info')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.base, borderRadius: 24 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: space.md },
  rowCompact: { gap: space.md, paddingVertical: space.sm },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  tileCompact: { width: 32, height: 32, borderRadius: 10 },
  consent: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH, paddingVertical: space.sm },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  consentText: { flex: 1 },
  help: { gap: space.sm },
  helpToggle: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: MIN_TOUCH },
});
