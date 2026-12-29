import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassCard, Icon, KeyboardRoom, PrimaryButton, ScreenBackground, TextButton, TimeWheels, useTyping } from '@/components';
import { SentenceText } from '@/deal/Sentence';
import { usePact } from '@/deal/usePact';
import { PLAN_TONE, capital, planSentence, type PlanWord } from '@/deal/words';
import { tr } from '@/i18n';
import { nextWindow } from '@/lib/deepPause';
import { formatClock, weekdayName, weekdayShort } from '@/lib/format';
import { ALL_APPS, ALL_DAYS, WEEKDAYS, WEEKEND, comingUp, freshIdea, planIdeas, planProblem, type Plan } from '@/lib/plan';
import { refuseLockedPlan } from '@/services/locks';
import { deletePlan, savePlan } from '@/services/plans';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { toneOf } from '@/theme/colors';
import { Turtle } from '@/turtle';

const NAME_MAX = 24;
const leave = () => (router.canGoBack() ? router.back() : router.replace('/plans'));

/** One set time: a sentence like the agreement, and a tap on a word changes it (docs/TURTLE.md). */
export default function PlanScreen() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const pact = usePact();
  if (!pact.ready) return <ScreenBackground>{null}</ScreenBackground>;
  return <Sentence key={id ?? 'new'} stored={pact.plans.find((p) => p.id === id) ?? null} from={from ? Number(from) : null} names={pact.names} others={pact.plans} skipped={(pact.skips[id ?? ''] ?? 0) > pact.now.getTime()} />;
}

function newPlan(from: number | null, others: Plan[]): Plan {
  const idea = freshIdea(others);
  const hours = from !== null && Number.isFinite(from) ? { fromHour: from, toHour: (from + 2) % 24, days: ALL_DAYS, label: tr('Quiet') } : {};
  return { ...idea, ...hours, id: `plan-${Date.now()}`, packages: [ALL_APPS], unbreakable: false, enabled: true };
}

type Props = { stored: Plan | null; from: number | null; names: Record<string, string>; /** The ones there are already. */ others: Plan[]; /** It would run now, but the apps were opened again. */ skipped: boolean };

function Sentence({ stored, from, names, others, skipped }: Props) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const small = useWindowDimensions().height < 700;
  const [plan, setPlan] = useState<Plan>(() => stored ?? newPlan(from, others));
  // A new one starts with what it is for, and that fills in the rest.
  const [word, setWord] = useState<PlanWord>(stored || from !== null ? 'hours' : 'name');
  const [ownHours, setOwnHours] = useState(stored !== null || from !== null);
  const look = toneOf(c, PLAN_TONE[word]);
  const set = (patch: Partial<Plan>) => setPlan({ ...plan, ...patch });
  const now = new Date();
  const problem = planProblem(plan);
  const win = problem ? null : nextWindow({ ...plan, enabled: true }, now);
  const next = problem ? null : comingUp([{ ...plan, enabled: true }], now);
  // As it stands it runs now. With a lock on it there is nothing to change until it ends.
  const running = stored?.enabled ? nextWindow(stored, now) : null;
  const held = running?.active === true && stored!.unbreakable;
  const same = running?.active === true && JSON.stringify(plan) === JSON.stringify(stored);

  async function save() {
    if (problem || (stored && refuseLockedPlan(stored))) return;
    await savePlan({ ...plan, label: plan.label.trim() || tr('Quiet'), enabled: true });
    leave();
  }
  function remove() {
    if (!stored || refuseLockedPlan(stored)) return;
    Alert.alert(tr('Delete “{name}”?', { name: stored.label }), undefined, [
      { text: tr('Keep it'), style: 'cancel' },
      { text: tr('Delete'), style: 'destructive', onPress: () => void deletePlan(stored.id).then(leave) },
    ], { cancelable: true });
  }

  const typing = useTyping();
  const chip = (key: string, text: string, on: boolean, onPress: () => void, third = false) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.chip, third && styles.third, { borderColor: on ? c.ink : c.glassBorder, backgroundColor: on ? look.fill : c.glass }]}
    >
      <Text style={[t.button, { fontSize: 16, lineHeight: 21, textAlign: 'center', color: on ? c.textOnAccent : c.textPrimary }]}>{text}</Text>
    </Pressable>
  );
  const note = (text: string) => <Text style={[t.caption, styles.note, { fontSize: 14, color: c.textSecondary }]}>{text}</Text>;
  const sameDays = (days: number[]) => days.length === plan.days.length && days.every((d) => plan.days.includes(d));
  const everyApp = plan.packages.includes(ALL_APPS);
  const apps = Object.keys(names);
  function turnApp(pkg: string) {
    // From "all my apps": all of them but this one.
    const chosen = everyApp ? apps : plan.packages;
    set({ packages: chosen.includes(pkg) ? chosen.filter((p) => p !== pkg) : [...chosen, pkg] });
  }

  return (
    <ScreenBackground>
      <KeyboardRoom>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={leave} style={[styles.back, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
          <Icon name="back" size={20} color={c.textPrimary} strokeWidth={2.6} />
        </Pressable>
        <Text accessibilityRole="header" numberOfLines={1} style={[t.title, { flex: 1, fontSize: 24, lineHeight: 30, color: c.textPrimary }]}>
          {stored ? tr('Set time') : tr('A new set time')}
        </Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, small && { gap: space.md }]} keyboardShouldPersistTaps="handled">
        <GlassCard style={styles.sentence}>
          <SentenceText lines={planSentence(plan, names)} tone={(w: PlanWord) => PLAN_TONE[w]} size={small ? 19 : 21} ownLine={(w) => w === 'lock'} {...(held ? {} : { onWord: setWord })} />
        </GlassCard>

        {held ? <Turtle pose="guard" height={120} move="idle" style={styles.turtle} /> : <View style={[styles.panel, { backgroundColor: look.tint, borderColor: look.border }]}>
          {word === 'name' ? (
            <>
              <View style={styles.chips}>
                {planIdeas().map((idea) =>
                  chip(idea.label, idea.label, plan.label === idea.label, () => set(ownHours ? { label: idea.label } : idea), true),
                )}
              </View>
              <TextInput
                accessibilityLabel={tr('A name of your own')}
                placeholder={tr('Or a name of your own')}
                placeholderTextColor={c.textMuted}
                value={planIdeas().some((idea) => idea.label === plan.label) ? '' : plan.label}
                onChangeText={(label) => set({ label })}
                maxLength={NAME_MAX}
                style={[t.bodyMedium, styles.input, { color: c.textPrimary, borderColor: c.glassBorder, backgroundColor: c.glass }]}
              />
            </>
          ) : word === 'hours' ? (
            <TimeWheels
              from={plan.fromHour}
              to={plan.toHour}
              onChange={(fromHour, toHour) => {
                setOwnHours(true);
                set({ fromHour, toHour });
              }}
            />
          ) : word === 'days' ? (
            <>
              <View style={styles.days}>
                {ALL_DAYS.map((d) => {
                  const on = plan.days.includes(d);
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={weekdayName(d)}
                      hitSlop={{ top: 4, bottom: 4 }}
                      onPress={() => {
                        setOwnHours(true);
                        set({ days: on ? plan.days.filter((x) => x !== d) : [...plan.days, d] });
                      }}
                      style={[styles.day, { borderColor: on ? c.ink : c.glassBorder, backgroundColor: on ? look.fill : c.glass }]}
                    >
                      <Text style={[t.button, { fontSize: 14, lineHeight: 19, color: on ? c.textOnAccent : c.textSecondary }]}>{capital(weekdayShort(d))}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={styles.chips}>
                {([['all', tr('Every day'), ALL_DAYS], ['week', tr('Weekdays'), WEEKDAYS], ['weekend', tr('Weekend'), WEEKEND]] as const).map(([key, text, days]) =>
                  chip(key, text, sameDays([...days]), () => {
                    setOwnHours(true);
                    set({ days: [...days] });
                  }, true),
                )}
              </View>
            </>
          ) : word === 'apps' ? (
            <>
              <View style={styles.chips}>{chip('all', tr('All my apps'), everyApp, () => set({ packages: [ALL_APPS] }))}</View>
              {apps.length > 1 ? (
                <View style={styles.apps}>
                  {apps.map((pkg) => {
                    const on = everyApp || plan.packages.includes(pkg);
                    return (
                      <Pressable
                        key={pkg}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        accessibilityLabel={names[pkg]}
                        onPress={() => turnApp(pkg)}
                        style={[styles.app, { borderColor: on ? c.ink : c.glassBorder, backgroundColor: on ? look.fill : c.glass, opacity: on ? 1 : 0.65 }]}
                      >
                        <AppIcon packageName={pkg} label={names[pkg] ?? pkg} size={26} />
                        <Text numberOfLines={1} style={[t.bodyMedium, { flexShrink: 1, fontSize: 15, color: on ? c.textOnAccent : c.textPrimary }]}>{names[pkg]}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
              {everyApp ? note(tr('Also an app you choose later.')) : null}
            </>
          ) : (
            <>
              <View style={styles.chips}>
                {chip('open', tr('I can stop early'), !plan.unbreakable, () => set({ unbreakable: false }))}
                {chip('lock', tr('It is locked'), plan.unbreakable, () => set({ unbreakable: true }))}
              </View>
              {note(plan.unbreakable ? tr('It ends by itself. The emergency button on your shield still works.') : tr('On your shield and on Today you can open your apps again.'))}
            </>
          )}
        </View>}

        <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: problem ? c.amber : c.textSecondary }]}>
          {held
            ? tr('Running now, and locked until {time}. After that you can change it.', { time: formatClock(running!.end) })
            : same
              ? skipped ? tr('Not today any more: you opened your apps again.') : tr('Running now, until {time}.', { time: formatClock(running!.end) })
              : problem ?? (win?.active
            ? plan.unbreakable
              ? tr('It is {now} now, so this closes right away and stays locked until {time}.', { now: formatClock(now), time: formatClock(win.end) })
              : tr('It is {now} now, so this closes right away, until {time}.', { now: formatClock(now), time: formatClock(win.end) })
            : next
              ? tr('Starts {when}.', { when: next.when })
              : '')}
        </Text>
      </ScrollView>
      {held || typing ? null : (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.base }]}>
          <PrimaryButton label={tr('That’s the plan')} disabled={problem !== null} onPress={() => void save()} />
          {stored ? <TextButton label={tr('Delete')} onPress={remove} /> : null}
        </View>
      )}
      </KeyboardRoom>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  back: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.base },
  sentence: { padding: space.base },
  turtle: { alignSelf: 'center' },
  panel: { borderWidth: 2, borderRadius: 24, padding: space.md, gap: space.md, minHeight: 92, justifyContent: 'center' },
  note: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { flexGrow: 1, flexBasis: 0, minHeight: MIN_TOUCH, borderRadius: 16, borderWidth: 2, borderBottomWidth: 4, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  third: { flexBasis: '30%' },
  input: { minHeight: MIN_TOUCH, borderRadius: 16, borderWidth: 2, paddingHorizontal: space.md, fontSize: 16 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, minHeight: 44, borderRadius: 14, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  apps: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  app: { maxWidth: '100%', minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: 16, borderWidth: 2, borderBottomWidth: 4, paddingLeft: 9, paddingRight: 13 },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm },
});
