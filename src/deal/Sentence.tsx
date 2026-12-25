import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tr } from '@/i18n';
import type { Deal } from '@/lib/deal';
import { space, useTheme } from '@/theme';

import { WORD_COLOR, sentence, sentenceText, type Word } from './words';

const DARK = '#0A1120';

/** The sentence to change: each of its words is a button in its own color. */
export function SentenceEditor({ app, deal, open, onOpen, small = false }: { app: string; deal: Deal; open: Word; onOpen: (word: Word) => void; small?: boolean }) {
  const { c, t } = useTheme();
  const { first, lines } = sentence(app, deal);
  const size = small ? { fontSize: 22, lineHeight: 28 } : { fontSize: 25, lineHeight: 32 };
  const plain = [t.title, size, { color: c.textPrimary }];
  return (
    <View style={{ gap: small ? 0 : 3 }}>
      <Text style={plain}>{first}</Text>
      {lines.map((l) => {
        const on = open === l.word;
        return (
          <View key={l.word} style={styles.line}>
            {l.before ? <Text style={plain}>{l.before}</Text> : null}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              accessibilityLabel={tr('{word}. Tap to change.', { word: l.text })}
              hitSlop={4}
              onPress={() => onOpen(l.word)}
              style={({ pressed }) => [styles.outline, { borderColor: on ? '#FFFFFF' : 'transparent', opacity: pressed ? 0.8 : 1 }]}
            >
              <View style={[styles.word, { backgroundColor: WORD_COLOR[l.word] }]}>
                <Text style={[t.title, size, { color: DARK }]}>{l.text}</Text>
              </View>
            </Pressable>
            {/* A comma or a full stop belongs right behind the word. */}
            {l.after ? <Text style={[plain, /^[.,]/.test(l.after) ? styles.tight : null]}>{l.after}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

/** The same sentence, small, with the one word lit that the shield is about; or all of them, to look back at what was agreed. */
export function SentenceWhy({ app, deal, word }: { app: string; deal: Deal; word: Word | 'all' }) {
  const { c, t } = useTheme();
  const { first, lines } = sentence(app, deal);
  const all = word === 'all';
  const plain = [t.body, { fontSize: all ? 17 : 15, lineHeight: all ? 26 : 22, color: all ? c.textPrimary : c.textMuted }];
  // Loose words, so a line breaks where a sentence would.
  const words = (text: string, key: string) => text.split(' ').filter(Boolean).map((w, i) => <Text key={`${key}${i}`} style={plain}>{w}</Text>);
  return (
    <View accessible accessibilityLabel={sentenceText(app, deal)} style={[styles.why, { borderColor: c.glassBorder }]}>
      {words(first, 'first')}
      {lines.map((l) => {
        const lit = all || l.word === word;
        const stop = /^[.,]/.exec(l.after)?.[0] ?? '';
        return (
          <React.Fragment key={l.word}>
            {/* A sentence of its own, so a line of its own. */}
            {l.word === 'lock' ? <View style={styles.newLine} /> : null}
            {words(l.before, `${l.word}-before`)}
            <View style={styles.pair}>
              <View style={lit ? [styles.lit, { backgroundColor: WORD_COLOR[l.word] }] : null}>
                <Text style={lit ? [t.button, { fontSize: all ? 17 : 15, lineHeight: all ? 23 : 20, color: DARK }] : [plain, { color: c.textSecondary }]}>{l.text}</Text>
              </View>
              {stop ? <Text style={plain}>{stop}</Text> : null}
            </View>
            {words(l.after.slice(stop.length), `${l.word}-after`)}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  outline: { borderWidth: 2, borderRadius: 15, padding: 2, marginLeft: -2 },
  word: { minHeight: 40, borderRadius: 11, paddingHorizontal: 11, justifyContent: 'center' },
  tight: { marginLeft: -8 },
  why: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 4, rowGap: 2, borderWidth: 1, borderRadius: 18, backgroundColor: 'rgba(10,15,30,0.8)', paddingHorizontal: space.base, paddingVertical: space.md },
  newLine: { width: '100%', height: 0, marginBottom: -2 },
  pair: { flexDirection: 'row', alignItems: 'center' },
  lit: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 1 },
});
