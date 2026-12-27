import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, GlassButton, GlassCard, Icon, KeyboardRoom, PrimaryButton, ScreenBackground, TextButton, useTyping } from '@/components';
import DealEditor from '@/deal/DealEditor';
import { useDeals, type DealRow } from '@/deal/useDeals';
import { WORD_COLOR, planWhen, wholeDeal } from '@/deal/words';
import { tr } from '@/i18n';
import { dealDay, isHeld, isLooser, type Deal } from '@/lib/deal';
import { formatClock } from '@/lib/format';
import { closes, type Plan } from '@/lib/plan';
import { averageOpens } from '@/lib/usage';
import { dealsChanged } from '@/services/deal';
import { openAgainToday } from '@/services/doneForToday';
import * as systemUsage from '@/services/usage';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { MIN_TOUCH, space, useTheme } from '@/theme';

/** The agreement for one app: read the sentence, tap a word, change it (docs/AFSPRAAK.md). */
export default function DealScreen() {
  const { pkg = '' } = useLocalSearchParams<{ pkg?: string }>();
  const apps = useDeals();
  const row = apps.deals.find((r) => r.pkg === pkg);
  // Not chosen any more, or resting on the free version: there is nothing to agree on here.
  useEffect(() => {
    if (apps.ready && !row) router.replace('/(tabs)/today');
  }, [apps.ready, row]);
  if (!row) return <ScreenBackground>{null}</ScreenBackground>;
  return <Agreement key={pkg} row={row} all={apps.deals.map((r) => r.pkg)} plans={apps.plans.filter((p) => p.enabled && closes(p, pkg))} usual={apps.usual[pkg] ?? null} now={apps.now} reload={apps.reload} />;
}

const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/today'));

function Agreement({ row, all, plans, usual, now, reload }: { row: DealRow; all: string[]; /** Set times that close this app too. */ plans: Plan[]; usual: number | null; now: Date; reload: () => Promise<void> }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const small = useWindowDimensions().height < 700;
  const { pkg, label, saved, record, state, deal: today } = row;
  // What waits for tomorrow is what they chose last, so that is what they go on with.
  const waiting = saved.next && saved.next.day > dealDay(now) ? saved.next.deal : null;
  const [draft, setDraft] = useState<Deal>(waiting ?? today);
  const [opens, setOpens] = useState<number | null>(null);
  useEffect(() => {
    void systemUsage.completeDays(7).then((days) => setOpens(averageOpens(days, pkg))).catch(() => undefined);
  }, [pkg]);
  const chosen = useInstead((s) => s.chosen);
  const [edited, setEdited] = useState<string[] | null>(null);
  useEffect(() => void useInstead.getState().load(), []);
  const later = isLooser(draft, today) && isHeld(saved, record, now);
  /** What starts tomorrow is on screen, as it was left. */
  const untouched = waiting !== null && draft === waiting;
  const typing = useTyping();
  const scroll = useRef<ScrollView>(null);
  /** What there is to choose stands under the sentence, on most phones partly out of sight. */
  const showChoices = () => void setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);

  async function save(packages: string[]) {
    const store = useDeal.getState();
    if (edited) await useInstead.getState().choose(edited);
    if (untouched && packages.length === 1) return leave();
    if (packages.length > 1) await store.changeAll(packages, draft);
    else await store.change(pkg, draft);
    await dealsChanged(packages);
    leave();
  }

  return (
    <ScreenBackground>
      <KeyboardRoom>
      <View style={[styles.header, { paddingTop: insets.top + space.md }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={leave} style={[styles.back, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
          <Icon name="back" size={20} color={c.textPrimary} />
        </Pressable>
        <AppIcon packageName={pkg} label={label} size={34} />
        <Text accessibilityRole="header" numberOfLines={1} style={[t.heading, { flex: 1, fontSize: 18, lineHeight: 24, color: c.textPrimary }]}>
          {tr('My agreement')}
        </Text>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={[styles.content, small && { gap: space.md }]} keyboardShouldPersistTaps="handled">
        {state.kind === 'closed' && state.why === 'done' && state.until !== null ? (
          <GlassCard style={[styles.done, { backgroundColor: c.violetTint, borderColor: c.violetBorder }]}>
            <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{tr('Done for today · until {time}', { time: formatClock(new Date(state.until)) })}</Text>
            <TextButton label={tr('Open again')} onPress={() => void openAgainToday(pkg).then(() => dealsChanged([pkg])).then(reload)} />
          </GlassCard>
        ) : null}
        <DealEditor app={label} deal={draft} onChange={setDraft} usual={usual} opens={opens} before instead={edited ?? chosen} onInstead={setEdited} onPick={showChoices} />
        {later || waiting ? (
          <View style={[styles.later, { backgroundColor: 'rgba(56,189,248,0.10)', borderColor: 'rgba(125,211,252,0.45)' }]}>
            <Icon name="moon" size={18} color={c.link} />
            <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>
              {untouched && !later
                ? tr('This starts tomorrow. Today it stays: {deal}.', { deal: wholeDeal(today) })
                : !later
                ? tr('This holds from now on. What was waiting for tomorrow is gone.')
                : today.times === 0
                  ? tr('More room starts tomorrow. Today {app} stays closed.', { app: label })
                  : tr('More room starts tomorrow. Today it stays: {deal}.', { deal: wholeDeal(today) })}
            </Text>
          </View>
        ) : null}
        {plans.map((plan) => (
          <Pressable
            key={plan.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/plan', params: { id: plan.id } })}
            style={({ pressed }) => [styles.plan, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: pressed ? 0.7 : 1 }]}
          >
            <Icon name="cal" size={18} color={WORD_COLOR.from} />
            <View style={{ flex: 1 }}>
              <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{tr('Also closed: {plan}', { plan: plan.label })}</Text>
              <Text style={[t.caption, { color: c.textSecondary }]}>{planWhen(plan)}</Text>
            </View>
            <Icon name="chev" size={16} color={c.textMuted} />
          </Pressable>
        ))}
      </ScrollView>
      {typing ? null : <View style={[styles.footer, { paddingBottom: insets.bottom + space.base }]}>
        <PrimaryButton label={later ? tr('That’s the deal, from tomorrow') : tr('That’s the deal')} onPress={() => void save([pkg])} />
        {all.length > 1 ? <GlassButton label={tr('The same for all my apps')} onPress={() => void save([pkg, ...all.filter((p) => p !== pkg)])} /> : null}
      </View>}
      </KeyboardRoom>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  back: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.base },
  done: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: 20, paddingVertical: space.xs },
  later: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: 18, padding: space.md },
  plan: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: 18, paddingHorizontal: space.md, paddingVertical: space.sm },
  footer: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm },
});
