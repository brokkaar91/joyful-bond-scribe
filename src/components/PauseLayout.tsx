import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import { BUTTON_HEIGHT } from './Buttons';
import { SHORT_SCREEN } from './PauseShield';
import ScreenBackground from './ScreenBackground';

/**
 * The layout of every pause screen (Geoff, 2026-12-25).
 * Opening an app, a limit, the Scroll limit, Focus, an App block, "Done for
 * today", Strict mode and a blocked site all look the same and have everything
 * in the same place: whose pause it is, what is going on in one line, the
 * shield, one card, and the choices. Only the words and the fixed color of the
 * shield differ (four kinds, see ./PauseShield). Whatever else a
 * moment needs comes in a sheet over it, never in a screen of its own.
 */
export default function PauseLayout({
  icon,
  name,
  feature,
  preview = false,
  emergency,
  title,
  sub,
  shield,
  children,
  actions,
}: {
  /** The app or site this is about: its icon and its name. */
  icon: React.ReactNode;
  name: string;
  /** Which feature this is, under the name: "Scroll limit", "Focus". */
  feature: string;
  preview?: boolean;
  /** The emergency open (`EmergencyOpen`), always top right. */
  emergency?: React.ReactNode;
  title: string;
  sub: string;
  /** `BreathingShield` or `ClosedShield` (./PauseShield). */
  shield: React.ReactNode;
  /** At most one card. */
  children?: React.ReactNode;
  actions: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  // A small phone, or one set to show everything bigger: no room to keep free.
  const short = useWindowDimensions().height < SHORT_SCREEN;
  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.lg }, short && styles.tight]}>
        <View style={styles.top}>
          {icon}
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[t.bodyMedium, { color: c.textPrimary }]}>
              {name}
            </Text>
            <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary }]}>
              {preview ? `${feature} · ${tr('preview')}` : feature}
            </Text>
          </View>
          {emergency}
        </View>

        <View style={[styles.hero, !short && styles.heroRoom]}>
          <Text accessibilityRole="header" style={[t.display, short ? styles.titleShort : styles.title, { color: c.textPrimary }]}>
            {title}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{sub}</Text>
        </View>

        {shield}
        {children}
      </ScrollView>

      {/* Outside the scrolling part: on a small phone the last choice fell below the
          edge, and all of them have to be there at once (CLAUDE.md rule 5). */}
      <View style={[styles.actions, { paddingBottom: insets.bottom + space.base }]}>
        <View style={[styles.slots, !short && styles.slotsRoom]}>{actions}</View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  tight: { gap: space.sm, paddingBottom: space.sm },
  hero: { gap: 6 },
  title: { fontSize: 30, lineHeight: 34 },
  titleShort: { fontSize: 26, lineHeight: 30 },
  // Room for two lines of title and two under it, so the shield sits in the same place whatever the words are.
  heroRoom: { minHeight: 2 * 34 + 6 + 2 * 21 },
  actions: { paddingHorizontal: space.xl, paddingTop: space.sm },
  slots: { gap: 10 },
  // Room for three choices, so the first one is always in the same place too.
  slotsRoom: { minHeight: 3 * BUTTON_HEIGHT + 2 * 10 },
});
