import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, Bubble, GlassButton, GlassCard, Icon, Part, PrimaryButton, Reveal, ScreenBackground, TAB_BAR_HEIGHT, TextButton, ThingTile, thud, useOnShow } from '@/components';
import { DealText } from '@/deal/Sentence';
import WordSheet, { AddRuleSheet, WORD_THING } from '@/deal/WordSheet';
import { usePact } from '@/deal/usePact';
import { freeRules, minutesWord, nightWord, timesWord, wholeDeal, type Word } from '@/deal/words';
import { getSetting } from '@/db/repositories';
import { GameHeader } from '@/game/parts';
import { usePlay } from '@/game/usePlay';
import { tr, trCount } from '@/i18n';
import { hasRule, ownMax, type Deal, type Rule } from '@/lib/deal';
import { insteadInSentence, insteadWord } from '@/lib/instead';
import { capital } from '@/deal/words';
import { dealsChanged } from '@/services/deal';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { space, useTheme } from '@/theme';
import type { Tone } from '@/theme/colors';
import { Turtle, type ThingName } from '@/turtle';

/**
 * The agreement (docs/TURTLE.md): the turtle says it out loud, and under it every
 * line of it is a row to change. What everyone has comes first, then the rules
 * they added, and then what is closed next to it.
 */
export default function DealTab() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const pact = usePact();
  const play = usePlay();
  const instead = useInstead((s) => s.chosen);
  const [open, setOpen] = useState<{ word: Word; pkg: string | null } | null>(null);
  const [adding, setAdding] = useState(false);
  const [sites, setSites] = useState(0);
  /** "Deal!", for a moment. */
  const [agreed, setAgreed] = useState<{ n: number; later: boolean } | null>(null);
  const scroll = useRef<ScrollView>(null);
  useOnShow(useCallback(() => void getSetting<string[]>('blockedSites', []).then((s) => setSites(s.length)).catch(() => undefined), []));
  useEffect(() => void useInstead.getState().load(), []);
  useEffect(() => {
    if (!agreed) return;
    const id = setTimeout(() => setAgreed(null), 2600);
    return () => clearTimeout(id);
  }, [agreed]);

  const { deal: today, saved, mine } = pact;
  // What waits for tomorrow is what they chose last, so that is what they go on with.
  const later = saved?.next && today && saved.next.deal !== today ? saved.next.deal : null;
  const deal = later ?? today;
  const usual = mine.reduce((sum, a) => sum + (pact.usual[a.pkg] ?? 0), 0);

  async function change(wanted: Deal) {
    setOpen(null);
    const waits = await useDeal.getState().change(wanted);
    await dealsChanged();
    await pact.reload();
    thud(true);
    setAgreed({ n: Date.now(), later: waits });
    scroll.current?.scrollTo({ y: 0, animated: true });
  }
  async function changeInstead(list: string[]) {
    setOpen(null);
    await useInstead.getState().choose(list);
    thud(true);
    setAgreed({ n: Date.now(), later: false });
  }
  const tap = (word: Word, pkg: string | null = null) => (word === 'apps' ? router.push('/settings/apps') : setOpen({ word, pkg }));

  if (!pact.ready) return <ScreenBackground>{null}</ScreenBackground>;
  if (!deal || !today || mine.length === 0) {
    return (
      <ScreenBackground>
        <View style={[styles.content, { paddingTop: insets.top + space.sm }]}>
          <GameHeader play={play} />
          <GlassCard style={{ gap: space.md, alignItems: 'center', marginTop: space.xl }}>
            <Turtle pose="hello" height={140} move="hop" />
            <Text style={[t.title, { textAlign: 'center', color: c.textPrimary }]}>{tr('No agreement yet')}</Text>
            <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{tr('Choose your apps first. Then you agree on one thing with yourself.')}</Text>
            <PrimaryButton label={tr('Choose apps')} onPress={() => router.push('/settings/apps')} style={{ alignSelf: 'stretch' }} />
          </GlassCard>
        </View>
      </ScreenBackground>
    );
  }

  const packages = mine.map((a) => a.pkg);
  const owns = mine.filter((a) => ownMax(deal, a.pkg) !== null);
  const rules: (Rule | 'instead')[] = [...freeRules(deal, mine), ...(instead.length === 0 ? (['instead'] as const) : [])];
  const added = owns.length > 0 || instead.length > 0 || (['night', 'times', 'lock'] as const).some((r) => hasRule(deal, r, packages));

  return (
    <ScreenBackground>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}>
        <GameHeader play={play} />
        <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>{tr('Your agreement')}</Text>

        <Bubble at={58}>
          <DealText apps={mine} deal={deal} instead={instead.length > 0 ? insteadInSentence(instead) : null} size={20} onWord={(w, pkg) => tap(w, pkg ?? null)} />
        </Bubble>
        <View style={styles.speaker}>
          <Turtle key={agreed?.n ?? 0} pose={agreed ? 'joy' : 'hello'} height={104} move={agreed ? 'hop' : 'idle'} />
          <View style={{ flex: 1, gap: 6 }}>
            {agreed ? (
              <Reveal play kind="pop" key={agreed.n}>
                <Text accessibilityLiveRegion="polite" style={[t.title, { color: c.textPrimary }]}>{agreed.later ? tr('Deal, from tomorrow!') : tr('It’s a deal!')}</Text>
              </Reveal>
            ) : later ? (
              <View style={[styles.waits, { backgroundColor: c.skyTint, borderColor: c.skyBorder }]}>
                <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textPrimary }]}>{tr('This starts tomorrow. Today it stays: {deal}.', { deal: wholeDeal(mine, today) })}</Text>
                <TextButton label={tr('Leave it as it is')} onPress={() => void change(today)} style={styles.undo} />
              </View>
            ) : (
              <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('Tap a word to change it. You make the deal, I keep you to it.')}</Text>
            )}
          </View>
        </View>

        <Part title={tr('For every day')} />
        <GlassCard padded={false} style={styles.card}>
          <Line first thing="phone" title={trCount(mine.length, 'Your app', 'Your apps')} value={mine.length === 1 ? mine[0]!.label : trCount(mine.length, '{n} app', '{n} apps')} onPress={() => tap('apps')} />
          <Line {...WORD_THING.day} title={mine.length === 1 ? tr('Minutes a day') : tr('A day, together')} value={deal.day === null ? tr('no maximum') : minutesWord(deal.day)} onPress={() => tap('day')} />
          <Line {...WORD_THING.stretch} title={tr('In one go')} value={minutesWord(deal.stretch)} onPress={() => tap('stretch')} />
        </GlassCard>

        <Part title={tr('Your own rules')} />
        {added ? (
          <GlassCard padded={false} style={styles.card}>
            {[
              ...owns.map((a) => {
                const max = ownMax(deal, a.pkg)!;
                return { key: a.pkg, el: <Line icon={<AppIcon packageName={a.pkg} label={a.label} size={44} />} title={a.label} value={max === 0 ? tr('stays closed') : tr('at most {time}', { time: minutesWord(max) })} onPress={() => tap('own', a.pkg)} /> };
              }),
              ...(hasRule(deal, 'night') ? [{ key: 'night', el: <Line {...WORD_THING.night} title={tr('Closed at night')} value={nightWord(deal)} onPress={() => tap('night')} /> }] : []),
              ...(deal.times !== null ? [{ key: 'times', el: <Line {...WORD_THING.times} title={tr('How often')} value={tr('at most {time}', { time: timesWord(deal.times) })} onPress={() => tap('times')} /> }] : []),
              ...(hasRule(deal, 'lock', packages) ? [{ key: 'lock', el: <Line {...WORD_THING.lock} title={tr('Used up is used up')} value={tr('until tomorrow')} onPress={() => tap('lock')} /> }] : []),
              ...(instead.length > 0 ? [{ key: 'instead', el: <Line {...WORD_THING.instead} title={tr('Then I’ll …')} value={instead.length <= 2 ? capital(instead.map(insteadWord).join(', ')) : trCount(instead.length, '{n} idea', '{n} ideas')} onPress={() => tap('instead')} /> }] : []),
            ].map(({ key, el }, i) => React.cloneElement(el, { key, first: i === 0 }))}
          </GlassCard>
        ) : (
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{tr('You don’t need any. Add one when something keeps going wrong.')}</Text>
        )}
        {rules.length > 0 ? <GlassButton label={tr('+ Add a rule')} onPress={() => setAdding(true)} /> : null}

        <Part title={tr('Closed as well')} />
        <GlassCard padded={false} style={styles.card}>
          <Line first thing="calendar" tone="mint" title={tr('Set times')} value={pact.next ? `${pact.next.plan.label}, ${pact.next.when}` : pact.plans.length > 0 ? trCount(pact.plans.length, '{n} set time', '{n} set times') : tr('Like while you study')} onPress={() => router.push(pact.plans.length > 0 ? '/plans' : '/plan')} />
          <Line thing="globe" tone="sky" title={tr('Websites')} value={sites > 0 ? trCount(sites, '{n} site closed', '{n} sites closed') : tr('In your browser')} onPress={() => router.push('/settings/sites')} />
        </GlassCard>
      </ScrollView>

      <AddRuleSheet visible={adding} rules={rules} onClose={() => setAdding(false)} onPick={(rule) => { setAdding(false); setTimeout(() => setOpen({ word: rule, pkg: null }), 220); }} />
      <WordSheet word={open?.word ?? null} pkg={open?.pkg ?? null} deal={deal} today={today} held={pact.held} apps={mine} instead={instead} usual={usual} onSave={(d) => void change(d)} onInstead={(l) => void changeInstead(l)} onClose={() => setOpen(null)} />
    </ScreenBackground>
  );
}

/** One line of it: what it is about, and what they agreed. */
function Line({ thing, tone = 'mint', icon, title, value, onPress, first = false }: { thing?: ThingName; tone?: Tone; icon?: React.ReactNode; title: string; value: string; onPress: () => void; first?: boolean }) {
  const { c, t } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${value}`} accessibilityHint={tr('Tap to change it')} onPress={onPress} style={({ pressed }) => [styles.line, !first && { borderTopWidth: 2, borderTopColor: c.hairline }, { opacity: pressed ? 0.65 : 1 }]}>
      {icon ?? <ThingTile name={thing!} tone={tone} />}
      <View style={{ flex: 1 }}>
        <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{title}</Text>
        <Text numberOfLines={2} style={[t.heading, { fontSize: 18, lineHeight: 23, color: c.textPrimary }]}>{value}</Text>
      </View>
      <Icon name="chev" size={18} color={c.textMuted} strokeWidth={2.4} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.md },
  speaker: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: -2, minHeight: 104 },
  waits: { borderRadius: 18, borderWidth: 2, paddingHorizontal: space.md, paddingTop: space.sm },
  undo: { alignSelf: 'flex-start', paddingHorizontal: 0, minHeight: 40 },
  card: { paddingHorizontal: space.md },
  line: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
