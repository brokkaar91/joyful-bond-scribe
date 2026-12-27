import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import ButtonFill from '@/components/ButtonFill';
import Icon from '@/components/Icon';
import { tr } from '@/i18n';
import type { Deal } from '@/lib/deal';
import type { Plan } from '@/lib/plan';
import { space, useTheme } from '@/theme';

import { WORD_COLOR, lineText, planColor, planSentence, sentence, sticks, type Line, type Word } from './words';

const DARK = '#0A1120';

type EditorProps<W extends string> = {
  lines: Line<W>[];
  color: (word: W) => string;
  /** The word its choices are shown for; null while nothing can be changed. */
  open: W | null;
  onOpen: (word: W) => void;
  /** For a line that was added: takes it out again. Undefined for one that is always there. */
  onRemove?: (word: W) => (() => void) | undefined;
  small?: boolean;
};

/** A sentence to change: each of its words is a button in its own color, and a line that was added can go again. */
export function SentenceEditor<W extends string>({ lines, color, open, onOpen, onRemove, small = false }: EditorProps<W>) {
  const { c, t } = useTheme();
  const size = small ? { fontSize: 22, lineHeight: 28 } : { fontSize: 25, lineHeight: 32 };
  const plain = [t.title, size, { color: c.textPrimary }];
  return (
    <View style={{ gap: small ? 0 : 3 }}>
      {lines.map((parts, l) => {
        const word = parts.find((p) => p.word)?.word;
        const remove = word && onRemove?.(word);
        return (
        <View key={l} style={styles.row}>
        <View style={[styles.line, { flex: 1 }]}>
          {parts.map(({ text, word }, i) => {
            if (!word) return <Text key={i} style={[plain, i > 0 && sticks(parts[i]) ? styles.tight : null]}>{text}</Text>;
            const on = open === word;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ expanded: on }}
                accessibilityLabel={tr('{word}. Tap to change.', { word: text })}
                hitSlop={4}
                onPress={() => onOpen(word)}
                style={({ pressed }) => [styles.outline, { borderColor: on ? '#FFFFFF' : 'transparent', opacity: pressed ? 0.8 : 1 }]}
              >
                <View style={[styles.word, word === 'instead' ? null : { backgroundColor: color(word) }]}>
                  {word === 'instead' ? <ButtonFill radius={11} /> : null}
                  <Text style={[t.title, size, { color: DARK }]}>{text}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        {remove ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Take out: {line}', { line: lineText([parts]).replace(/[.,]$/, '') })} onPress={remove} style={({ pressed }) => [styles.remove, { opacity: pressed ? 0.5 : 1 }]}>
            <Icon name="close" size={20} color={c.textMuted} strokeWidth={2.2} />
          </Pressable>
        ) : null}
        </View>
        );
      })}
    </View>
  );
}

/** A sentence, small, with the words lit that it is about now; or all of them, to look back at what was agreed. */
function SentenceSmall<W extends string>({ lines, color, lit, large = false, ownLine }: { lines: Line<W>[]; color: (word: W) => string; lit: (word: W) => boolean; large?: boolean; ownLine: (word: W) => boolean }) {
  const { c, t } = useTheme();
  const plain = [t.body, { fontSize: large ? 17 : 15, lineHeight: large ? 26 : 22, color: large ? c.textPrimary : c.textMuted }];
  // Loose words, so a line breaks where a sentence would; a full stop stays with the word before it.
  const pieces = lines.flatMap((parts, l) => [
    // A sentence of its own, so a line of its own.
    ...(parts.some((p) => p.word && ownLine(p.word)) ? [<View key={`${l}new`} style={styles.newLine} />] : []),
    ...parts.flatMap(({ text, word }, i) => {
      const next = parts[i + 1];
      const stop = sticks(next) ? next!.text.charAt(0) : '';
      if (word) {
        const on = lit(word);
        return [
          <View key={`${l}-${i}`} style={styles.pair}>
            <View style={on ? [styles.lit, word === 'instead' ? null : { backgroundColor: color(word) }] : null}>
              {on && word === 'instead' ? <ButtonFill radius={8} /> : null}
              <Text style={on ? [t.button, { fontSize: large ? 17 : 15, lineHeight: large ? 23 : 20, color: DARK }] : [plain, { color: c.textSecondary }]}>{text}</Text>
            </View>
            {stop ? <Text style={plain}>{stop}</Text> : null}
          </View>,
        ];
      }
      const rest = i > 0 && sticks(parts[i]) ? text.slice(1) : text;
      return rest.split(' ').filter(Boolean).map((w, k) => <Text key={`${l}-${i}-${k}`} style={plain}>{w}</Text>);
    }),
  ]);
  return (
    <View accessible accessibilityLabel={lineText(lines)} style={[styles.why, { borderColor: c.glassBorder }]}>
      {pieces}
    </View>
  );
}

/**
 * The agreement of an app on its shield: its two lines and the rule that applies
 * now; or in the setup, whole. What they do instead always looks like the button it is.
 */
export function SentenceWhy({ app, deal, word, instead }: { app: string; deal: Deal; word: Word | 'all'; instead?: { text: string; does: boolean } | null }) {
  return <SentenceSmall lines={sentence(app, deal, { instead, ...(word === 'all' ? {} : { about: word }) })} color={(w) => WORD_COLOR[w]} lit={(w) => word === 'all' || w === word || w === 'instead'} large={word === 'all'} ownLine={(w) => w === 'lock' || w === 'instead'} />;
}

/** The set time on the shield it brings up. */
export function PlanWhy({ plan, labels }: { plan: Plan; labels: Record<string, string> }) {
  return <SentenceSmall lines={planSentence(plan, labels)} color={planColor} lit={(w) => w === 'hours'} ownLine={(w) => w === 'lock'} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  remove: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  outline: { borderWidth: 2, borderRadius: 15, padding: 2, marginLeft: -2 },
  word: { minHeight: 40, borderRadius: 11, paddingHorizontal: 11, justifyContent: 'center' },
  tight: { marginLeft: -8 },
  why: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4, rowGap: 2, borderWidth: 1, borderRadius: 18, backgroundColor: 'rgba(10,15,30,0.8)', paddingHorizontal: space.base, paddingVertical: space.md },
  newLine: { width: '100%', height: 0, marginBottom: -2 },
  pair: { flexDirection: 'row', alignItems: 'center' },
  lit: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 1 },
});
