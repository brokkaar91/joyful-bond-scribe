import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space, useTheme } from '@/theme';
import { toneOf, type Tone } from '@/theme/colors';

import { SHORT_SCREEN } from './PauseTurtle';
import ScreenBackground from './ScreenBackground';

/**
 * The layout of every shield (docs/TURTLE.md). Whatever brings it up, everything
 * is in the same place: whose it is, what is left, one line, the turtle, and the
 * choices. Only the turtle and the words differ. Whatever else a moment needs
 * comes in a sheet over it, never in a screen of its own.
 */
export default function PauseLayout({ icon, name, emergency, tag, tone = 'mint', title, sub, turtle, children, actions }: {
  /** The app or site this is about: its icon and its name. */
  icon: React.ReactNode;
  name: string;
  /** The emergency open (`EmergencyOpen`), always top right. */
  emergency?: React.ReactNode;
  /** Under the name: what is left, or until when it is closed. */
  tag?: string | null;
  tone?: Tone;
  title: string;
  sub?: string;
  /** `BreathingTurtle` or `StandingTurtle` (./PauseTurtle). */
  turtle: React.ReactNode;
  /** At most one card. */
  children?: React.ReactNode;
  actions: React.ReactNode;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  // A small phone, or one set to show everything bigger: no room to keep free.
  const short = useWindowDimensions().height < SHORT_SCREEN;
  const look = toneOf(c, tone);
  // A long one ("Your 20 minutes of Instagram are used up") stays on two lines.
  const size = (short ? 29 : 35) - (title.length > 32 ? 5 : 0);
  return (
    <ScreenBackground high>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, gap: short ? space.sm : space.md }]}>
        <View style={styles.top}>
          {icon}
          <Text numberOfLines={1} style={[t.heading, { flexShrink: 1, fontSize: 20, lineHeight: 26, color: c.textPrimary }]}>{name}</Text>
          <View style={{ flex: 1 }} />
          {emergency}
        </View>
        <View style={[styles.words, !short && { minHeight: 118 }]}>
          <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={2} style={[t.display, { fontSize: size, lineHeight: Math.round(size * 1.18), textAlign: 'center', color: c.textPrimary }]}>{title}</Text>
          {tag ? (
            <View style={[styles.tag, { backgroundColor: look.tint, borderColor: look.border }]}>
              <Text style={[t.button, { fontSize: 15, lineHeight: 20, color: look.text }]}>{tag}</Text>
            </View>
          ) : null}
          {sub ? <Text style={[t.body, { fontSize: 16, lineHeight: 22, textAlign: 'center', color: c.textSecondary }]}>{sub}</Text> : null}
        </View>
        <View style={styles.turtle}>{turtle}</View>
        {children}
      </ScrollView>

      {/* Outside the scrolling part: on a small phone the last choice fell below the
          edge, and all of them have to be there at once (CLAUDE.md rule 5). */}
      <View style={[styles.actions, { paddingBottom: insets.bottom + space.sm }]}>{actions}</View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.lg, paddingBottom: space.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
  words: { alignItems: 'center', gap: 8 },
  tag: { borderRadius: 999, borderWidth: 2, paddingHorizontal: 14, paddingVertical: 3 },
  turtle: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: 6 },
});
