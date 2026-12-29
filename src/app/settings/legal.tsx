import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { GlassCard, SettingsScreen } from '@/components';
import legal from '@/data/legal.json';
import { language, tr } from '@/i18n';
import { formatDay } from '@/lib/format';
import { space, useTheme } from '@/theme';

type Both = { en: string; nl: string };
type Section = { h: Both; list?: { en: string[]; nl: string[] }; p?: Both };

/** Privacy and terms, whole, in the app itself: to read without a connection. The website shows the same file (src/data/legal.json). */
export default function Legal() {
  const { c, t } = useTheme();
  const { page } = useLocalSearchParams<{ page?: string }>();
  const text = page === 'terms' ? legal.terms : legal.privacy;
  const lang = language();
  return (
    <SettingsScreen title={text.title[lang]} subtitle={text.intro[lang]}>
      {(text.sections as Section[]).map((s) => (
        <GlassCard key={s.h.en} style={styles.card}>
          <Text accessibilityRole="header" style={[t.heading, { color: c.textPrimary }]}>{s.h[lang]}</Text>
          {s.list?.[lang].map((line) => (
            <View key={line} style={styles.line}>
              <View style={[styles.dot, { backgroundColor: c.accent }]} />
              <Text style={[t.body, styles.text, { flex: 1, color: c.textSecondary }]}>{line}</Text>
            </View>
          ))}
          {s.p ? <Text style={[t.body, styles.text, { color: c.textSecondary }]}>{s.p[lang]}</Text> : null}
        </GlassCard>
      ))}
      <Text style={[t.caption, { textAlign: 'center', color: c.textMuted }]}>{tr('Last changed on {date}', { date: formatDay(new Date(`${legal.updated}T12:00:00`).getTime()) })}</Text>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  text: { fontSize: 15, lineHeight: 22 },
  line: { flexDirection: 'row', gap: space.sm },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 8 },
});
