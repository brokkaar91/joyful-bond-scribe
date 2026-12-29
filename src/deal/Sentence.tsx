import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/i18n';
import type { Deal } from '@/lib/deal';
import type { Plan } from '@/lib/plan';
import { space, useTheme } from '@/theme';
import { toneOf, type Tone } from '@/theme/colors';

import { PLAN_TONE, WORD_TONE, lineText, planSentence, sentence, sticks, type Line, type Named, type Word } from './words';

type Props<W extends string> = {
  lines: Line<W>[];
  tone: (word: W) => Tone;
  size?: number;
  /** A tap on a word that can be changed. Without it they are only to read. */
  onWord?: (word: W, pkg?: string) => void;
  /** The word it is about now: the others step back. Undefined: all of them have their color. */
  lit?: W | null;
  /** Its words start on a line of their own. */
  ownLine?: (word: W) => boolean;
};

/**
 * A sentence that reads as one, with its words in color. Loose words, so a line
 * breaks where a sentence would; a comma or full stop stays with the word before it.
 */
export function SentenceText<W extends string>({ lines, tone, size = 20, onWord, lit, ownLine }: Props<W>) {
  const { c, t } = useTheme();
  const high = Math.round(size * 1.35);
  const plain = [t.bodyMedium, { fontSize: size, lineHeight: high, color: lit === undefined ? c.textPrimary : c.textSecondary }];
  const pieces = lines.flatMap((parts, l) => [
    ...(l > 0 && parts.some((p) => p.word && ownLine?.(p.word)) ? [<View key={`${l}new`} style={styles.newLine} />] : []),
    ...parts.flatMap(({ text, word, pkg }, i) => {
      const next = parts[i + 1];
      const stop = sticks(next) ? next!.text.charAt(0) : '';
      if (word) {
        const on = lit === undefined || lit === word;
        const chip = (
          <View style={on ? [styles.word, { backgroundColor: toneOf(c, tone(word)).fill, borderRadius: size * 0.4 }] : null}>
            <Text style={on ? [t.button, { fontSize: size, lineHeight: high, color: c.textOnAccent }] : [plain, { color: c.textPrimary }]}>{text}</Text>
          </View>
        );
        return [
          <View key={`${l}-${i}`} style={styles.pair}>
            {onWord ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr('{word}. Tap to change.', { word: text })} hitSlop={6} onPress={() => onWord(word, pkg)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                {chip}
              </Pressable>
            ) : chip}
            {stop ? <Text style={plain}>{stop}</Text> : null}
          </View>,
        ];
      }
      const rest = i > 0 && sticks(parts[i]) ? text.slice(1) : text;
      return rest.split(' ').filter(Boolean).map((w, k) => <Text key={`${l}-${i}-${k}`} style={plain}>{w}</Text>);
    }),
  ]);
  return (
    <View {...(onWord ? {} : { accessible: true, accessibilityLabel: lineText(lines) })} style={[styles.sentence, { columnGap: size * 0.26, rowGap: size * 0.18 }]}>
      {pieces}
    </View>
  );
}

const onItsOwn = (w: Word) => w === 'lock' || w === 'instead';

/** The agreement, whole. */
export function DealText({ apps, deal, instead, size, onWord }: { apps: Named[]; deal: Deal; instead?: { text: string; does: boolean } | null; size?: number; onWord?: (word: Word, pkg?: string) => void }) {
  return <SentenceText lines={sentence(apps, deal, instead)} tone={(w) => WORD_TONE[w]} ownLine={onItsOwn} {...(size ? { size } : {})} {...(onWord ? { onWord } : {})} />;
}

/** The set time on the shield it brings up. */
export function PlanText({ plan, labels, size = 16 }: { plan: Plan; labels: Record<string, string>; size?: number }) {
  return <SentenceText lines={planSentence(plan, labels)} tone={(w) => PLAN_TONE[w]} lit="hours" size={size} ownLine={(w) => w === 'lock'} />;
}

const styles = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  word: { paddingHorizontal: 8 },
  newLine: { width: '100%', height: 0, marginBottom: -space.xs },
  pair: { flexDirection: 'row', alignItems: 'center' },
});
