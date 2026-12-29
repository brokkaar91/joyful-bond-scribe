import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, Bubble, GlassCard, OnboardingStep, Part, Reveal, useIntro } from '@/components';
import InsteadPicker from '@/deal/InsteadPicker';
import { DealText } from '@/deal/Sentence';
import { Stepper } from '@/deal/Steppers';
import WordSheet from '@/deal/WordSheet';
import { minutesWord, type Named, type Word } from '@/deal/words';
import { tr } from '@/i18n';
import { appName } from '@/lib/appName';
import { DAY_STEPS, stepDay, stretchFor, suggestDeal, weeklyGain, type Deal } from '@/lib/deal';
import { formatMinutes } from '@/lib/format';
import { insteadInSentence, withTyped } from '@/lib/instead';
import { AFTER_DEAL, STEP } from '@/lib/onboardingSteps';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';
import { Turtle } from '@/turtle';

/** So many icons fit next to each other. */
const MAX_ICONS = 7;

/**
 * The one question of the setup (docs/TURTLE.md): a sentence that is filled in
 * already, at about half of what they do now, for all their apps together. The
 * minutes have buttons of their own; every other word opens with a tap.
 */
export default function DealStep() {
  const { c, t } = useTheme();
  const play = useIntro();
  const rows = useUsage((s) => s.apps);
  const baseline = useSettings((s) => s.baseline);
  const usual = useMemo(() => baseline?.perAppDailyMinutes ?? {}, [baseline]);
  const apps: Named[] = useMemo(
    () =>
      rows
        .filter((a) => a.selected && a.category !== 'ai')
        .map((a) => ({ pkg: a.package, label: appName(a.package, a.label) }))
        .sort((a, b) => (usual[b.pkg] ?? 0) - (usual[a.pkg] ?? 0)),
    [rows, usual],
  );
  const before = (baseline?.daysMeasured ?? 0) > 0 ? apps.reduce((sum, a) => sum + (usual[a.pkg] ?? 0), 0) : 0;
  // Back on this step: the sentence they made, not our suggestion again.
  const made = useDeal((s) => s.saved?.deal);
  const [edited, setEdited] = useState<Deal | null>(null);
  const deal = edited ?? made ?? suggestDeal(before);
  const [open, setOpen] = useState<{ word: Word; pkg: string | null } | null>(null);
  const [instead, setInstead] = useState<string[]>(() => useInstead.getState().chosen);
  const [typed, setTyped] = useState('');
  useEffect(() => void useDeal.getState().load(), []);

  async function save() {
    await Promise.all([useDeal.getState().begin(deal), useInstead.getState().choose(withTyped(instead, typed))]);
    router.push(AFTER_DEAL);
  }

  if (apps.length === 0) {
    return (
      <OnboardingStep step={STEP.deal} title={tr('Nothing to agree on yet')} subtitle={tr('You chose no apps. You can do that any time on Today, and make your agreement then.')} onContinue={() => router.push(AFTER_DEAL)}>
        <View style={styles.center}><Turtle pose="tea" height={170} move="idle" /></View>
      </OnboardingStep>
    );
  }

  const changeDay = (up: boolean) => {
    const day = stepDay(deal.day, up);
    setEdited({ ...deal, day, stretch: day === null ? deal.stretch : Math.min(deal.stretch, Math.max(5, stretchFor(day))) });
  };
  const gain = before > 0 ? weeklyGain(before, deal) : 0;
  return (
    <OnboardingStep step={STEP.deal} title={tr('Make a deal with your turtle')} ctaLabel={tr('It’s a deal!')} onContinue={() => void save()}>
      <Bubble at={48}>
        <DealText apps={apps} deal={deal} instead={instead.length > 0 ? insteadInSentence(instead) : null} size={19} onWord={(word, pkg) => (word === 'apps' ? router.back() : setOpen({ word, pkg: pkg ?? null }))} />
      </Bubble>
      <View style={styles.speaker}>
        <Turtle pose="hello" height={96} move={play ? 'hop' : 'idle'} />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={styles.apps} accessible accessibilityLabel={apps.map((a) => a.label).join(', ')}>
            {apps.slice(0, MAX_ICONS).map((a) => <AppIcon key={a.pkg} packageName={a.pkg} label={a.label} size={30} />)}
          </View>
          <Text style={[t.body, { fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{tr('Tap a word to change it. You make the deal, I keep you to it.')}</Text>
        </View>
      </View>

      <GlassCard style={styles.card}>
        <Text style={[t.heading, { textAlign: 'center', color: c.textPrimary }]}>{apps.length === 1 ? tr('Minutes a day') : tr('Minutes a day, together')}</Text>
        <Stepper label={tr('Minutes a day')} value={deal.day === null ? tr('No maximum') : minutesWord(deal.day)} noLess={deal.day === DAY_STEPS[0]} noMore={deal.day === null} less={() => changeDay(false)} more={() => changeDay(true)} />
        {before > 0 ? (
          <Text accessibilityLiveRegion="polite" style={[t.body, { fontSize: 15, lineHeight: 21, textAlign: 'center', color: c.textSecondary }]}>
            {gain > 0 ? tr('Now it is {time} a day. This gives you {gain} a week back.', { time: formatMinutes(Math.round(before)), gain: formatMinutes(gain) }) : tr('Now it is {time} a day.', { time: formatMinutes(Math.round(before)) })}
          </Text>
        ) : null}
      </GlassCard>

      <Reveal play={play} delay={500} style={{ gap: space.md }}>
        <Part title={tr('And what will you do instead?')} />
        <Text style={[t.body, { fontSize: 15, lineHeight: 21, marginTop: -space.sm, color: c.textSecondary }]}>{tr('Tick a few. Your turtle suggests one when it matters.')}</Text>
        <InsteadPicker chosen={instead} onChange={setInstead} typed={typed} onType={setTyped} />
      </Reveal>
      <WordSheet word={open?.word ?? null} pkg={open?.pkg ?? null} deal={deal} today={deal} held={false} apps={apps} instead={instead} usual={before} onSave={(d) => { setOpen(null); setEdited(d); }} onInstead={(list) => { setOpen(null); setInstead(list); }} onClose={() => setOpen(null)} />
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', paddingVertical: space.lg },
  speaker: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: -4 },
  apps: { flexDirection: 'row', gap: 6 },
  card: { gap: space.sm, padding: space.base },
});
