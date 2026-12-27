import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import Icon from '@/components/Icon';
import { useTyping } from '@/components/KeyboardRoom';
import { tr, trCount } from '@/i18n';
import { LATE_FROM, MAX_TIMES, TURN_MINUTES, dealMinutes, isLate, morningAfter, type Deal } from '@/lib/deal';
import { formatClock, formatHour, formatMinutes } from '@/lib/format';
import { INSTEAD_KEYS, MOST_INSTEAD, OWN_MAX, insteadIcon, insteadInSentence, insteadWord, ownInstead, ownWords } from '@/lib/instead';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { SentenceEditor } from './Sentence';
import { WORD_COLOR, capital, sentence, timesWord, type Word } from './words';

/**
 * The sentence, the choice behind the word that was tapped, and what it comes
 * to against now. The same in the setup and for one app later (docs/AFSPRAAK.md).
 */
export default function DealEditor({
  app,
  deal,
  onChange,
  usual,
  opens,
  count = 1,
  before = false,
  instead,
  onInstead,
  onPick,
}: {
  /** "Instagram", or "each app" in the setup. */
  app: string;
  deal: Deal;
  onChange: (deal: Deal) => void;
  /** Minutes a day in these apps before ScreenLimit; null when that was not measured. */
  usual: number | null;
  /** How often a day this app is opened now; null when unknown. */
  opens: number | null;
  /** How many apps get this sentence. */
  count?: number;
  /** ScreenLimit works already, so `usual` is what it was before. */
  before?: boolean;
  /** What they do instead: one list for all their apps (@/lib/instead). */
  instead: string[];
  onInstead: (list: string[]) => void;
  /** A word was tapped: what to choose from is right under the sentence. */
  onPick?: () => void;
}) {
  const { c, t } = useTheme();
  const small = useWindowDimensions().height < 700;
  const [picked, setPicked] = useState<Word>('times');
  /** Their own words, until they add them. */
  const [typed, setTyped] = useState('');
  /** Their own ones that were just unticked: still there to tick again, until they leave. */
  const [off, setOff] = useState<string[]>([]);
  // "Not at all" and "as often as I like" have fewer words to choose from.
  const word: Word = (deal.times === 0 && picked !== 'instead') || (deal.times === null && picked === 'lock') ? 'times' : picked;
  const color = WORD_COLOR[word];
  const set = (patch: Partial<Deal>) => onChange({ ...deal, ...patch });
  function addOwn() {
    const id = ownInstead(typed);
    setTyped('');
    if (id && !instead.includes(id)) onInstead([...instead, id].slice(-MOST_INSTEAD));
  }
  // The keyboard put away without "Add": what stands there was meant to count, and saving would lose it.
  const typing = useTyping();
  const wasTyping = useRef(false);
  useEffect(() => {
    if (wasTyping.current && !typing) addOwn();
    wasTyping.current = typing;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typing]);

  const chip = (key: string, text: string, on: boolean, patch: Partial<Deal>, third = false) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={() => set(patch)}
      style={[styles.chip, third && styles.third, { borderColor: on ? color : c.glassBorder, backgroundColor: on ? `${color}33` : c.glass }]}
    >
      <Text style={[t.button, { fontSize: 15, textAlign: 'center', color: on ? c.textPrimary : c.textSecondary }]}>{text}</Text>
    </Pressable>
  );
  const note = (text: string) => <Text style={[t.caption, styles.note, { fontSize: 14, color: c.textSecondary }]}>{text}</Text>;
  const step = (sign: '−' | '+', label: string, times: number | null, off: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={() => set({ times })}
      style={({ pressed }) => [styles.step, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: off ? 0.35 : pressed ? 0.6 : 1 }]}
    >
      <Text style={[t.title, { fontSize: 26, lineHeight: 30, color: c.textPrimary }]}>{sign}</Text>
    </Pressable>
  );
  const often = deal.times === null;

  return (
    <View style={{ gap: small ? space.md : space.base }}>
      <SentenceEditor lines={sentence(app, deal, insteadInSentence(instead))} color={(w) => WORD_COLOR[w]} open={word} onOpen={(w) => { setPicked(w); onPick?.(); }} small={small} />

      <View style={[styles.panel, { backgroundColor: c.glass, borderColor: `${color}99` }]}>
        {word === 'times' ? (
          <View style={styles.steps}>
            {step('−', tr('Fewer times'), often ? MAX_TIMES : Math.max(0, (deal.times ?? 0) - 1), deal.times === 0)}
            <View style={styles.now} accessible accessibilityLiveRegion="polite">
              <Text style={[t.stat, { color: c.textPrimary }]}>{often ? tr('No maximum') : deal.times === 0 ? tr('0 times') : timesWord(deal.times!)}</Text>
              <Text style={[t.caption, styles.note, { fontSize: 14, color: c.textSecondary }]}>
                {often
                  ? tr('The shield still asks every time')
                  : deal.times === 0
                    ? tr('{app} stays closed', { app: capital(app) })
                    : opens !== null && opens > 0
                      ? trCount(opens, 'Now: once a day', 'Now: {n} times a day')
                      : tr('a day')}
              </Text>
            </View>
            {/* From "not at all" up: at least once, with the other words as they were. */}
            {step('+', tr('More times'), often ? null : deal.times! >= MAX_TIMES ? null : deal.times! + 1, often)}
          </View>
        ) : word === 'minutes' ? (
          <>
            <View style={styles.chips}>{TURN_MINUTES.map((m) => chip(String(m), String(m), deal.minutes === m, { minutes: m }))}</View>
            {note(tr('Minutes at a time. Then the shield is back.'))}
          </>
        ) : word === 'from' ? (
          <>
            <View style={styles.chips}>
              {LATE_FROM.map((h) => chip(String(h), formatHour(h), deal.from === h, { from: h }, true))}
              {chip('never', tr('Never'), deal.from === null, { from: null }, true)}
            </View>
            {note(
              deal.from === null
                ? tr('At night {app} opens too.', { app })
                : tr('From then on {app} is closed, until {time}.', { app, time: formatClock(morningAfter(new Date())) }),
            )}
          </>
        ) : word === 'instead' ? (
          <>
            {note(tr('Tick a few. Your shield shows one at a time, one that suits the moment.'))}
            <View style={styles.chips}>
              {/* Their own first: those say most about them. */}
              {[...instead.filter((id) => ownWords(id) !== null), ...off.filter((id) => !instead.includes(id)), ...INSTEAD_KEYS].map((id) => {
                const on = instead.includes(id);
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    onPress={() => {
                      if (on && ownWords(id) !== null) setOff([...off.filter((x) => x !== id), id]);
                      onInstead(on ? instead.filter((x) => x !== id) : [...instead, id].slice(-MOST_INSTEAD));
                    }}
                    style={[styles.chip, styles.idea, { borderColor: on ? color : c.glassBorder, backgroundColor: on ? `${color}33` : c.glass }]}
                  >
                    <Icon name={on ? 'check' : insteadIcon(id)} size={17} color={on ? color : c.textMuted} strokeWidth={on ? 2.8 : 1.9} />
                    <Text style={[t.button, { flexShrink: 1, fontSize: 15, color: on ? c.textPrimary : c.textSecondary }]}>{insteadWord(id)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.own}>
              <TextInput
                accessibilityLabel={tr('Your own words')}
                placeholder={tr('Your own: play the guitar')}
                placeholderTextColor={c.textMuted}
                value={typed}
                onChangeText={setTyped}
                onSubmitEditing={addOwn}
                onBlur={addOwn}
                maxLength={OWN_MAX}
                autoCapitalize="none"
                returnKeyType="done"
                style={[t.body, styles.input, { color: c.textPrimary, borderColor: typed ? color : c.glassBorder }]}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Add')} accessibilityState={{ disabled: !typed.trim() }} disabled={!typed.trim()} onPress={addOwn} style={[styles.add, { backgroundColor: c.accent, opacity: typed.trim() ? 1 : 0.35 }]}>
                <Icon name="plus" size={20} color={c.textOnAccent} strokeWidth={2.4} />
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={styles.chips}>
              {chip('lock', tr('It stays closed'), deal.lock, { lock: true })}
              {chip('extra', tr('One more is okay'), !deal.lock, { lock: false })}
            </View>
            {note(tr('What happens when your times are used up?'))}
          </>
        )}
      </View>

      {isLate(deal, new Date()) ? (
        <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: WORD_COLOR.from }]}>
          {tr('It is {now} now, so {app} is closed until {time}.', { now: formatClock(new Date()), app, time: formatClock(morningAfter(new Date())) })}
        </Text>
      ) : null}
      {/* What they do instead changes nothing about the minutes, and typing needs the room. */}
      {word === 'instead' ? null : <Gain total={dealMinutes(deal)} usual={usual} count={count} before={before} />}
    </View>
  );
}

/** What the sentence comes to, against now. */
function Gain({ total, usual, count, before }: { total: number | null; usual: number | null; count: number; before: boolean }) {
  const { c, t } = useTheme();
  const say = (text: string, color: string = c.textSecondary) => <Text style={[t.body, { fontSize: 15, lineHeight: 21, color }]}>{text}</Text>;
  if (total === null) return say(tr('No fixed total, but you think about it every time.'));
  const then = total * count;
  const now = Math.round(usual ?? 0);
  if (now < 1) return then > 0 ? say(tr('At most {time} a day.', { time: formatMinutes(then) })) : null;
  const less = then < now;
  const bar = (label: string, min: number, color: string) => (
    <View style={styles.bar} accessible accessibilityLabel={`${label}: ${formatMinutes(min)}`}>
      <Text style={[t.caption, styles.barLabel, { fontSize: 14, color: c.textSecondary }]}>{label}</Text>
      <View style={{ flex: 1 }}>
        <View style={{ height: 12, borderRadius: 6, backgroundColor: color, width: `${Math.max(3, Math.min(100, (min / Math.max(now, then)) * 100))}%` }} />
      </View>
      <Text style={[t.bodyMedium, styles.barValue, { fontSize: 15, color: c.textPrimary }]}>{formatMinutes(min)}</Text>
    </View>
  );
  return (
    <View style={{ gap: 7 }}>
      {bar(before ? tr('Before') : tr('Now'), now, c.textMuted)}
      {/* Not "Now": that is how often they open it these days, right above. */}
      {bar(before ? tr('Agreed') : tr('Then'), then, less ? c.accent : c.amber)}
      {less ? say(tr('You get {time} a week back.', { time: formatMinutes((now - then) * 7) }), c.textPrimary) : say(before ? tr('That is not less than before, so it will not help.') : tr('That is not less than now, so it will not help.'), c.amber)}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1.5, borderRadius: 22, padding: space.md, gap: space.sm, minHeight: 92, justifyContent: 'center' },
  steps: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  step: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  now: { flex: 1, alignItems: 'center', gap: 2 },
  note: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexGrow: 1, flexBasis: 0, minHeight: MIN_TOUCH, borderRadius: 15, borderWidth: 1.5, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  third: { flexBasis: '30%' },
  idea: { flexBasis: '45%', flexDirection: 'row', gap: 7, paddingHorizontal: 8 },
  own: { flexDirection: 'row', gap: space.sm },
  input: { flex: 1, minHeight: MIN_TOUCH, borderWidth: 1.5, borderRadius: 15, paddingHorizontal: space.md, fontSize: 16 },
  add: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  barLabel: { width: 62 },
  barValue: { minWidth: 62, textAlign: 'right' },
});
