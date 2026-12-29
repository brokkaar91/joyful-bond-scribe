import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon, BottomSheet, Icon, PrimaryButton, SelectPill, TextButton, ThingTile } from '@/components';
import { tr } from '@/i18n';
import {
  DAY_STEPS, EXTRA_MIN, FIRST_TIMES, LATE_FROM, NIGHT, OPEN_FROM, STRETCHES, TIMES, firstOwn, hasRule, isLooser, ownMax, stepDay, stepThrough, stretchFor, withOwn, withRule,
  type Deal, type Rule,
} from '@/lib/deal';
import { withTyped } from '@/lib/instead';
import { formatHour } from '@/lib/format';
import { space, useTheme } from '@/theme';
import type { Tone } from '@/theme/colors';
import type { ThingName } from '@/turtle';

import InsteadPicker from './InsteadPicker';
import { OwnStepper, Stepper } from './Steppers';
import { minutesWord, timesWord, type Named, type Word } from './words';

/** The drawing of each word, on its row and at the top of its sheet. */
export const WORD_THING: Record<Exclude<Word, 'apps'>, { thing: ThingName; tone: Tone }> = {
  day: { thing: 'clock', tone: 'gold' },
  stretch: { thing: 'hourglass', tone: 'lime' },
  own: { thing: 'phone', tone: 'coral' },
  night: { thing: 'moon', tone: 'sky' },
  times: { thing: 'footsteps', tone: 'gold' },
  lock: { thing: 'lock', tone: 'mint' },
  instead: { thing: 'heart', tone: 'coral' },
};

/** The question each rule answers, and what it does. */
export function ruleWords(rule: Rule | 'instead'): { question: string; title: string; text: string } {
  return {
    own: { question: tr('Which app?'), title: tr('One app gets less'), text: tr('For the app that eats up everything. It gets a limit of its own, within the minutes you have together.') },
    night: { question: tr('When?'), title: tr('Closed at night'), text: tr('No scrolling in bed. In the morning they open by themselves again.') },
    times: { question: tr('How often?'), title: tr('Open less often'), text: tr('For who keeps having a quick look. It counts for all your apps together.') },
    lock: { question: tr('How strict?'), title: tr('Used up is used up'), text: tr('Without this rule you can take {n} more minutes, after a wait that gets longer. With it they stay closed until tomorrow.', { n: EXTRA_MIN }) },
    instead: { question: tr('And then?'), title: tr('Then I’ll …'), text: tr('Decide now what you do at that moment. Your shield gives you one of them, another one every time.') },
  }[rule];
}

type SheetProps = {
  /** The word that is open; null: none. */
  word: Word | null;
  pkg?: string | null;
  deal: Deal;
  /** What holds today: a looser sentence may have to wait. */
  today: Deal;
  held: boolean;
  apps: Named[];
  instead: string[];
  /** Minutes these apps took together before; 0 when unknown. */
  usual: number;
  onSave: (deal: Deal) => void;
  onInstead: (list: string[]) => void;
  onClose: () => void;
};

/** One word of the agreement: change it here, and see at once what it means. */
export default function WordSheet(props: SheetProps) {
  return props.word === null || props.word === 'apps' ? null : <Sheet key={`${props.word}${props.pkg ?? ''}`} {...props} word={props.word} />;
}

function Sheet({ word, pkg, deal, today, held, apps, instead, usual, onSave, onInstead, onClose }: SheetProps & { word: Exclude<Word, 'apps'> }) {
  const { c, t } = useTheme();
  const packages = apps.map((a) => a.pkg);
  const isNew = word !== 'instead' && word !== 'day' && word !== 'stretch' && word !== 'own' && !hasRule(deal, word, packages);
  /** An app for a new limit of its own: the one that was tapped, or the one that comes first. */
  const [draft, setDraft] = useState<Deal>(() => {
    if (word === 'own') return pkg && ownMax(deal, pkg) === null ? withOwn(deal, pkg, firstOwn(deal)) : deal;
    return isNew ? withRule(deal, word as Exclude<Rule, 'own'>, true) : deal;
  });
  const [list, setList] = useState(instead);
  const [typed, setTyped] = useState('');
  const { thing, tone } = WORD_THING[word];
  const waits = held && isLooser(draft, today);
  const added = word !== 'day' && word !== 'stretch' && !isNew;

  const title = word === 'day' ? (apps.length === 1 ? tr('Minutes a day') : tr('Minutes a day, together')) : word === 'stretch' ? tr('In one go') : ruleWords(word).title;
  const text =
    word === 'day'
      ? apps.length === 1
        ? tr('That is how long you use {app} in a day.', { app: apps[0]!.label })
        : tr('For your {n} apps together. Whatever one uses, the others can’t.', { n: apps.length })
      : word === 'stretch'
        ? tr('Then your turtle comes by, and you choose: stop, or go on for a while.')
        : ruleWords(word).text;

  function body() {
    switch (word) {
      case 'day': {
        const { day } = draft;
        const change = (up: boolean) => {
          const next = stepDay(day, up);
          setDraft({ ...draft, day: next, stretch: next === null ? draft.stretch : Math.min(draft.stretch, Math.max(5, stretchFor(next), draft.stretch <= next ? draft.stretch : 0)) });
        };
        return (
          <>
            <Stepper label={title} value={day === null ? tr('No maximum') : minutesWord(day)} noLess={day === DAY_STEPS[0]} noMore={day === null} less={() => change(false)} more={() => change(true)} />
            {usual > 0 ? (
              <Text style={[t.body, styles.note, { color: c.textSecondary }]}>
                {day === null || day >= usual
                  ? tr('Before, you used {time} a day.', { time: minutesWord(Math.round(usual)) })
                  : tr('Before, you used {time} a day. This gives you {gain} a week back.', { time: minutesWord(Math.round(usual)), gain: minutesWord(Math.round((usual - day) * 7)) })}
              </Text>
            ) : null}
          </>
        );
      }
      case 'stretch':
        return <Pills steps={STRETCHES.filter((s) => draft.day === null || s <= Math.max(5, draft.day))} value={draft.stretch} text={(s) => tr('{m} min', { m: s })} onChange={(stretch) => setDraft({ ...draft, stretch })} />;
      case 'own':
        return (
          <View style={{ gap: space.md }}>
            {apps.filter((a) => (pkg ? a.pkg === pkg : true)).map((a) => (
              <View key={a.pkg} style={styles.app}>
                <View style={styles.name}>
                  <AppIcon packageName={a.pkg} label={a.label} size={34} />
                  <Text numberOfLines={1} style={[t.heading, { flex: 1, color: c.textPrimary }]}>{a.label}</Text>
                </View>
                <OwnStepper value={ownMax(draft, a.pkg)} total={draft.day} first={firstOwn(draft)} onChange={(max) => setDraft(withOwn(draft, a.pkg, max))} />
              </View>
            ))}
          </View>
        );
      case 'night':
        return (
          <View style={{ gap: space.md }}>
            <View style={{ gap: 4 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Closed from')}</Text>
              <Stepper label={tr('Closed from')} value={formatHour(draft.from ?? NIGHT.from)} noLess={draft.from === LATE_FROM[0]} noMore={draft.from === LATE_FROM[LATE_FROM.length - 1]} less={() => setDraft({ ...draft, from: around(LATE_FROM, draft.from ?? NIGHT.from, -1) })} more={() => setDraft({ ...draft, from: around(LATE_FROM, draft.from ?? NIGHT.from, 1) })} />
            </View>
            <View style={{ gap: 4 }}>
              <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Open again at')}</Text>
              <Stepper label={tr('Open again at')} value={formatHour(draft.till)} noLess={draft.till === OPEN_FROM[0]} noMore={draft.till === OPEN_FROM[OPEN_FROM.length - 1]} less={() => setDraft({ ...draft, till: around(OPEN_FROM, draft.till, -1) })} more={() => setDraft({ ...draft, till: around(OPEN_FROM, draft.till, 1) })} />
            </View>
          </View>
        );
      case 'times': {
        const at = draft.times ?? FIRST_TIMES;
        return <Stepper label={title} value={timesWord(at)} noLess={at === TIMES[0]} noMore={at === TIMES[TIMES.length - 1]} less={() => setDraft({ ...draft, times: stepThrough(TIMES, at, false) })} more={() => setDraft({ ...draft, times: stepThrough(TIMES, at, true) })} />;
      }
      case 'lock':
        return null;
      case 'instead':
        return <InsteadPicker chosen={list} onChange={setList} typed={typed} onType={setTyped} />;
    }
  }

  function save() {
    if (word === 'instead') onInstead(withTyped(list, typed));
    else onSave(draft);
  }
  function remove() {
    if (word === 'instead') onInstead([]);
    else if (word === 'own') onSave(apps.reduce((d, a) => (!pkg || a.pkg === pkg ? withOwn(d, a.pkg, null) : d), deal));
    else onSave(withRule(deal, word as Exclude<Rule, 'own'>, false));
  }
  const takesOut = added && !(word === 'instead' && instead.length === 0) && !(word === 'own' && (pkg ? ownMax(deal, pkg) === null : !hasRule(deal, 'own', packages)));

  return (
    <BottomSheet
      visible
      onClose={onClose}
      footer={
        <View style={{ gap: 2 }}>
          {waits ? <Text style={[t.caption, styles.note, { color: c.textSecondary, marginBottom: 6 }]}>{tr('You opened your apps already today, so more room starts tomorrow.')}</Text> : null}
          <PrimaryButton label={isNew ? tr('Add this rule') : waits ? tr('Deal, from tomorrow') : tr('Deal!')} onPress={save} />
          {takesOut ? <TextButton label={tr('Take this rule out')} onPress={remove} /> : <TextButton label={tr('Not now')} onPress={onClose} />}
        </View>
      }
    >
      <View style={styles.head}>
        <ThingTile name={thing} tone={tone} size={60} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{title}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{text}</Text>
        </View>
      </View>
      {body()}
    </BottomSheet>
  );
}

/** One place on in a list that goes past midnight, without falling off it. */
function around(steps: readonly number[], at: number, by: 1 | -1): number {
  const i = steps.indexOf(at);
  return steps[Math.min(steps.length - 1, Math.max(0, (i < 0 ? 0 : i) + by))]!;
}

function Pills({ steps, value, text, onChange }: { steps: readonly number[]; value: number; text: (n: number) => string; onChange: (n: number) => void }) {
  return (
    <View accessibilityRole="radiogroup" style={styles.pills}>
      {steps.map((s) => <SelectPill key={s} label={text(s)} selected={s === value} onPress={() => onChange(s)} />)}
    </View>
  );
}

/** What can still be added, each with the question it answers. */
export function AddRuleSheet({ visible, rules, onPick, onClose }: { visible: boolean; rules: (Rule | 'instead')[]; onPick: (rule: Rule | 'instead') => void; onClose: () => void }) {
  const { c, t } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} footer={undefined}>
      <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{tr('Add a rule')}</Text>
      <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('Pick what fits you. You can always take it out again.')}</Text>
      {rules.map((rule) => {
        const { question, title } = ruleWords(rule);
        const { thing, tone } = WORD_THING[rule];
        return (
          <Pressable key={rule} accessibilityRole="button" accessibilityLabel={`${question} ${title}`} onPress={() => onPick(rule)} style={({ pressed }) => [styles.rule, { backgroundColor: c.glass, borderColor: c.glassBorder, borderBottomColor: c.edge, opacity: pressed ? 0.7 : 1 }]}>
            <ThingTile name={thing} tone={tone} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={[t.caption, { color: c.link }]}>{question}</Text>
              <Text style={[t.heading, { color: c.textPrimary }]}>{title}</Text>
            </View>
            <Icon name="plus" size={22} color={c.link} strokeWidth={3} />
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  note: { textAlign: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  app: { gap: 6 },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rule: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 22, borderWidth: 2, borderBottomWidth: 4, padding: space.md },
});
