import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FactCard, ScreenBackground, TextButton, Tile } from '@/components';
import { NEEDS, type NeedKey } from '@/data/goals';
import { usePause } from '@/store/pause';
import { space, useTheme } from '@/theme';

/**
 * P3 — "What are you looking for?"
 *
 * One tap, no right or wrong. The answer picks the alternative on P4 and feeds
 * the "Why you reach" section of the week view and the weekly report.
 */
export default function NeedScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const [busy, setBusy] = useState(false);

  async function choose(need: NeedKey) {
    if (busy) return;
    setBusy(true);
    router.push({ pathname: '/pause/alternative', params: { need } });
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg },
        ]}
      >
        <Text style={[t.display, { color: c.textPrimary }]}>What are you looking for?</Text>
        <Text style={[t.body, { color: c.textSecondary }]}>One tap. No right or wrong.</Text>

        <View style={styles.grid}>
          {NEEDS.map((n) => (
            <Tile
              key={n.key}
              label={n.label}
              selected={false}
              onPress={() => void choose(n.key)}
              style={styles.tile}
            />
          ))}
        </View>

        {active?.fact ? <FactCard fact={active.fact} compact /> : null}

        <TextButton label="Skip" onPress={() => router.back()} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.base },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '45%' },
});
