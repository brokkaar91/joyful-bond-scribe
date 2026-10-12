import React, { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { Chip, GlassCard, SettingsScreen } from '@/components';
import { FACTS, THEME_LABELS, type FactTheme } from '@/data/facts';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

const BADGE_LABEL = {
  get strong() { return tr('Strong · randomised trial'); },
  get study() { return tr('Study · association'); },
  get early() { return tr('Early · small study'); },
} as const;

/**
 * L1 — the awareness library.
 *
 * Every fact, grouped by theme, each with its source, year and how strong the
 * evidence is. Honest about the cost, always with a way forward, and never a
 * medical claim.
 */
export default function Library() {
  const { c, t } = useTheme();
  const [filter, setFilter] = useState<FactTheme | null>(null);

  const themes = [...new Set(FACTS.map((f) => f.theme))];
  const shown = filter ? FACTS.filter((f) => f.theme === filter) : FACTS;

  return (
    <SettingsScreen
      backLabel={tr('Settings')}
      title={tr('Awareness library')}
      subtitle={tr('What too much phone and AI can cost. One fact per pause, never the same one twice in a week.')}
    >
      <View style={styles.filters}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: filter === null }}
          onPress={() => setFilter(null)}
          style={styles.filter}
        >
          <Chip label={tr('All')} tone={filter === null ? 'tint' : 'neutral'} />
        </Pressable>
        {themes.map((theme) => (
          <Pressable
            key={theme}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === theme }}
            onPress={() => setFilter(theme)}
            style={styles.filter}
          >
            <Chip label={THEME_LABELS[theme]} tone={filter === theme ? 'tint' : 'neutral'} />
          </Pressable>
        ))}
      </View>

      {shown.map((fact) => (
        <Pressable
          key={fact.id}
          accessibilityRole="link"
          accessibilityLabel={tr('{text} Source: {source}, {year}. Open the source.', { text: fact.text, source: fact.source, year: fact.year })}
          onPress={() => void Linking.openURL(fact.url)}
        >
          <GlassCard style={styles.card}>
            <Chip label={BADGE_LABEL[fact.badge]} tone="tint" />
            <Text style={[t.body, { color: c.textPrimary }]}>{fact.text}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>
              {tr('{source}, {year} · tap to read the source', { source: fact.source, year: fact.year })}
            </Text>
          </GlassCard>
        </Pressable>
      ))}

      <Text style={[t.caption, { color: c.textMuted }]}>
        {tr('ScreenLimit reports findings. It does not give medical or therapeutic advice, and none of this is a diagnosis.')}
      </Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  // The chip is small; the touch area around it is a full 48 dp.
  filter: { minHeight: 48, justifyContent: 'center' },
  card: { gap: space.sm },
});
