import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Bar, BottomSheet, GlassCard, LogoLockup, Part, Pill, PrimaryButton, ThingTile } from '@/components';
import { tr, trCount } from '@/i18n';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { day as DAY } from '@/theme/colors';
import { Thing, Turtle, type ThingName } from '@/turtle';

import { DAYS_A_SPARE, MOST_SPARE, SHELLS, type QuestNow, type RivalId, type Runner } from './rules';
import type { PlayNow } from './usePlay';
import { QUEST_LOOK, daysInRow, placeWord, questState, questText, runnerName, shellsWord } from './words';

/** The parts of the game that more than one screen shows. */

// ------------------------------------------------------------------ at the top of a screen

/** The name of the app, and the days in a row next to it. */
export function GameHeader({ play }: { play: PlayNow | null }) {
  const [open, setOpen] = useState(false);
  const streak = play?.game.streak.now ?? 0;
  return (
    <View style={styles.header}>
      <LogoLockup />
      <View style={{ flex: 1 }} />
      {play ? (
        <Pill
          thing={streak > 0 ? 'flame' : 'flameOff'}
          tone="gold"
          text={daysInRow(streak)}
          label={trCount(streak, '{n} day in a row', '{n} days in a row')}
          onPress={() => setOpen(true)}
        />
      ) : null}
      {play ? <StreakSheet play={play} visible={open} onClose={() => setOpen(false)} /> : null}
    </View>
  );
}

/** How the days in a row work, and how many spare shields there are. */
function StreakSheet({ play, visible, onClose }: { play: PlayNow; visible: boolean; onClose: () => void }) {
  const { c, t } = useTheme();
  const { now, best, spare, toSpare } = play.game.streak;
  return (
    <BottomSheet visible={visible} onClose={onClose} footer={<PrimaryButton label={tr('Got it')} onPress={onClose} />}>
      <View style={styles.center}>
        <Thing name={now > 0 ? 'flame' : 'flameOff'} size={104} />
        <Text accessibilityRole="header" style={[t.display, { textAlign: 'center', color: c.textPrimary }]}>{now > 0 ? trCount(now, '{n} day in a row', '{n} days in a row') : tr('Your flame lights tomorrow')}</Text>
        <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>
          {now > 0
            ? tr('Every day you keep to your agreement makes it longer. A hard day only makes it wait.')
            : tr('Keep to your agreement today, and it starts tomorrow morning.')}
        </Text>
      </View>
      <GlassCard style={{ gap: space.md }}>
        <View style={styles.row}>
          {Array.from({ length: MOST_SPARE }, (_, i) => <Thing key={i} name={i < spare ? 'spare' : 'shieldOff'} size={44} style={{ opacity: i < spare ? 1 : 0.5 }} />)}
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{trCount(spare, '{n} spare shield', '{n} spare shields')}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('It catches one day that went far past your agreement.')}</Text>
          </View>
        </View>
        {spare < MOST_SPARE ? (
          <View style={{ gap: 6 }}>
            <Bar share={toSpare / DAYS_A_SPARE} color={c.sky} />
            <Text style={[t.caption, { color: c.textSecondary }]}>{trCount(DAYS_A_SPARE - toSpare, 'One more good day for the next one', '{n} more good days for the next one')}</Text>
          </View>
        ) : null}
      </GlassCard>
      {best > now ? <Text style={[t.caption, { textAlign: 'center', color: c.textMuted }]}>{trCount(best, 'Your longest row: {n} day', 'Your longest row: {n} days')}</Text> : null}
    </BottomSheet>
  );
}

// ------------------------------------------------------------------ quests

/** Today's three, with what each brings and a chest for all of them. */
export function QuestCard({ quests }: { quests: QuestNow[] }) {
  const { c, t } = useTheme();
  if (quests.length === 0) return null;
  const done = quests.filter((q) => q.done).length;
  const all = done === quests.length;
  return (
    <View style={{ gap: space.sm }}>
      <Part title={tr('Today’s quests')} right={<Text style={[t.bodyMedium, { fontSize: 15, color: c.textSecondary }]}>{tr('{at} of {goal}', { at: done, goal: quests.length })}</Text>} />
      <GlassCard padded={false} style={{ paddingHorizontal: space.md, paddingVertical: 4 }}>
        {quests.map((q, i) => (
          <View
            key={q.id}
            accessible
            accessibilityLabel={`${questText(q.id)}. ${questState(q)}. ${shellsWord(SHELLS.quest)}`}
            style={[styles.quest, i > 0 && { borderTopWidth: 2, borderTopColor: c.hairline }]}
          >
            <ThingTile name={q.done ? 'check' : QUEST_LOOK[q.id].thing} tone={QUEST_LOOK[q.id].tone} off={q.lost} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: q.lost ? c.textMuted : c.textPrimary }]}>{questText(q.id)}</Text>
              {q.goal > 1 && !q.done ? <Bar share={q.at / q.goal} height={10} color={c.accent} /> : <Text style={[t.caption, { color: q.done ? c.link : c.textSecondary }]}>{questState(q)}</Text>}
            </View>
            <Reward shells={SHELLS.quest} off={q.lost} />
          </View>
        ))}
        <View style={[styles.quest, { borderTopWidth: 2, borderTopColor: c.hairline }]} accessible accessibilityLabel={`${tr('All three')}. ${shellsWord(SHELLS.allQuests)}`}>
          <ThingTile name={all ? 'chestOpen' : 'chest'} tone="gold" off={quests.some((q) => q.lost)} />
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{all ? tr('The chest is open!') : tr('All three open the chest')}</Text>
            <Bar share={done / quests.length} height={10} color={c.gold} />
          </View>
          <Reward shells={SHELLS.allQuests} off={quests.some((q) => q.lost)} />
        </View>
      </GlassCard>
    </View>
  );
}

/** "+15" with a shell. */
export function Reward({ shells, off = false, size = 15 }: { shells: number; off?: boolean; size?: number }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.reward, { opacity: off ? 0.4 : 1 }]}>
      <Text style={[t.button, { fontSize: size, lineHeight: size * 1.35, color: c.textPrimary }]}>{`+${shells}`}</Text>
      <Thing name="shell" size={size * 1.5} />
    </View>
  );
}

// ------------------------------------------------------------------ the race

/** The face of someone in the race. */
export function Avatar({ id, size = 44, byDay = false }: { id: Runner['id']; size?: number; /** On a shared picture, which is always by day. */ byDay?: boolean }) {
  const { c: now } = useTheme();
  const c = byDay ? DAY : now;
  const rival: Record<RivalId, ThingName | null> = { whale: 'whale', hare: null, puffer: 'puffer', crab: 'crab', snail: 'snail', octopus: 'octopus' };
  const mine = id === 'me' || id === 'ghost';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: mine ? c.halo : c.skyTint, opacity: id === 'ghost' ? 0.55 : 1 }}>
      {mine ? (
        // Only his head: his feet would make it small.
        <View style={{ position: 'absolute', top: size * 0.1 }}><Turtle pose="hello" height={size * 1.65} /></View>
      ) : id === 'hare' ? (
        <View style={{ position: 'absolute', top: size * 0.02 }}><Turtle pose="hareOops" height={size * 1.75} skin="classic" /></View>
      ) : (
        <Thing name={rival[id as RivalId]!} size={size * 0.9} />
      )}
    </View>
  );
}

/** On Today: where you are in the race, and who to catch. */
export function RaceStrip({ play }: { play: PlayNow }) {
  const { c, t } = useTheme();
  const { me, ahead, behind } = play;
  const line = ahead
    ? tr('{shells} to pass {name}', { shells: shellsWord(ahead.shells - me.shells + 1), name: runnerName(ahead.id, play.name) })
    : behind
      ? tr('You are in front, {shells} ahead of {name}', { shells: shellsWord(me.shells - behind.shells), name: runnerName(behind.id, play.name) })
      : '';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${tr('The race of this week')}. ${tr('You are {place}', { place: placeWord(me.place) })}. ${line}`} onPress={() => router.navigate('/race')} style={({ pressed }) => [{ opacity: pressed ? 0.75 : 1 }]}>
      <GlassCard style={[styles.strip, { backgroundColor: c.skyTint, borderColor: c.skyBorder }]}>
        <View style={styles.faces}>
          <Avatar id={(ahead ?? behind)?.id ?? 'hare'} size={46} />
          <View style={[styles.front, { borderColor: c.skyTint }]}><Avatar id="me" size={46} /></View>
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('You are {place} in the race', { place: placeWord(me.place) })}</Text>
          <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{line}</Text>
        </View>
        <Thing name="flag" size={34} />
      </GlassCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH },
  center: { alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  quest: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 48, justifyContent: 'flex-end' },
  strip: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  faces: { width: 76, height: 50 },
  front: { position: 'absolute', left: 27, top: -2, borderRadius: 26, borderWidth: 3 },
});
