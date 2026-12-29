import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Fact } from '@/data/facts';
import { radius, space, useTheme } from '@/theme';
import { Chip } from './Primitives';
import { tr } from '@/i18n';

const badgeLabel = (badge: Fact['badge']): string =>
  ({
    strong: tr('Strong · randomized trial'),
    study: tr('Study · association'),
    early: tr('Early · small study'),
  })[badge];

/**
 * One awareness fact with its source and evidence badge (CLAUDE.md rule 6).
 * The highlighted part is rendered bold inside the sentence, as in the designs.
 * No medical or therapeutic claims: facts state findings, never advice.
 */
export default function FactCard({ fact, compact = false }: { fact: Fact; compact?: boolean }) {
  const { c, t } = useTheme();
  const [before, after] = splitOnHighlight(fact.text, fact.highlight);
  const badge = badgeLabel(fact.badge);

  return (
    <View style={[styles.card, { backgroundColor: c.glassSoft, borderColor: c.glassBorder }]}>
      {compact ? null : (
        <Text style={[t.label, { color: c.textMuted, marginBottom: space.sm }]}>{tr('Did you know')}</Text>
      )}
      <Text style={[t.body, { color: c.textPrimary }]}>
        {before}
        {fact.highlight ? (
          <Text style={{ fontFamily: t.label?.fontFamily, color: c.textPrimary }}>{fact.highlight}</Text>
        ) : null}
        {after}
      </Text>
      <View style={styles.footer}>
        <Text style={[t.caption, { color: c.textMuted }]}>
          {fact.source}, {fact.year}
        </Text>
        <Chip label={badge} tone="tint" />
      </View>
    </View>
  );
}

/** Split the sentence around the highlighted phrase, keeping punctuation. */
function splitOnHighlight(text: string, highlight?: string): [string, string] {
  if (!highlight) return [text, ''];
  const i = text.indexOf(highlight);
  if (i < 0) return [text, ''];
  return [text.slice(0, i), text.slice(i + highlight.length)];
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.base, gap: space.md },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, flexWrap: 'wrap' },
});
