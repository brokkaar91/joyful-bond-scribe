import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bar, BottomSheet, GlassCard, Icon, KeyboardRoom, Part, PrimaryButton, ScreenBackground, TAB_BAR_HEIGHT, thud } from '@/components';
import { useShareCard } from '@/components/ShareCard';
import RaceCard, { raceLine, type SharedRace } from '@/game/RaceCard';
import Track from '@/game/Track';
import { Avatar, GameHeader } from '@/game/parts';
import { BADGES, BADGE_SHELLS, RANKS, badgeCount, raceFrom, standings, tierOf, type BadgeId, type Race, type Tier } from '@/game/rules';
import { NAME_MAX, useGame } from '@/game/store';
import { usePlay, type PlayNow } from '@/game/usePlay';
import { BADGE_LOOK, badgeGoal, badgeName, placeWord, rankName, rivalLine, runnerName, shellsWord, skinName } from '@/game/words';
import { dateLocale, tr, trCount } from '@/i18n';
import { shareUrl } from '@/lib/feedback';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { toneOf } from '@/theme/colors';
import { Thing, Turtle, useSkin, type SkinId } from '@/turtle';

/**
 * The race (docs/TURTLE.md): the week against the hare and the others, the rank
 * all those shells make, the shells to wear, and the prizes. The fable is the
 * whole idea: who keeps going wins from who sprints.
 */
export default function RaceTab() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const play = usePlay();
  const [badge, setBadge] = useState<BadgeId | null>(null);
  const { share, making, layer } = useShareCard();
  /** Animals and shells only: never an app, never a minute. */
  const send = (what: SharedRace) => {
    thud();
    const text = tr('{line} My turtle and I play Turtle Mode: you win by putting your phone away.', { line: raceLine(what) });
    void share(<RaceCard {...what} />, [text, shareUrl()].filter(Boolean).join('\n'), tr('Share my race'));
  };
  if (!play) {
    return (
      <ScreenBackground>
        <View style={[styles.content, { paddingTop: insets.top + space.sm }]}>
          <GameHeader play={null} />
          <GlassCard style={{ alignItems: 'center', gap: space.sm, marginTop: space.xl }}>
            <Turtle pose="run" height={130} move="run" />
            <Text style={[t.title, { textAlign: 'center', color: c.textPrimary }]}>{tr('The race starts with your agreement')}</Text>
            <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{tr('Choose your apps, and you are at the start.')}</Text>
          </GlassCard>
        </View>
      </ScreenBackground>
    );
  }
  const left = play.daysLeft;
  return (
    <ScreenBackground>
      <KeyboardRoom>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + space.sm, paddingBottom: insets.bottom + TAB_BAR_HEIGHT + space.xl }]}>
          <GameHeader play={play} />
          <View style={styles.top}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>{tr('The race')}</Text>
              <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{left === 0 ? tr('The last day. Tomorrow morning you get your prize.') : trCount(left, 'Until Sunday. {n} more day after today.', 'Until Sunday. {n} more days after today.')}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr('Share my race')}
              disabled={making}
              onPress={() => send({ race: play.race, name: play.name, when: tr('This week'), over: false })}
              style={({ pressed }) => [styles.share, { backgroundColor: c.lime, borderColor: c.ink, borderBottomColor: c.limeEdge, opacity: pressed ? 0.8 : 1 }]}
            >
              <Icon name="share" size={18} color={c.textOnAccent} strokeWidth={2.4} />
              <Text style={[t.button, { fontSize: 16, lineHeight: 21, color: c.textOnAccent }]}>{tr('Share')}</Text>
            </Pressable>
          </View>
          <Track play={play} />
          <Standings play={play} />
          <Rank play={play} />
          <Wardrobe play={play} />
          <Part title={tr('Prizes')} />
          <View style={styles.badges}>
            {BADGES.map(({ id }) => <Badge key={id} id={id} count={badgeCount(id, play.game)} onPress={() => setBadge(id)} />)}
          </View>
          {play.game.races.length > 0 ? <PastRaces races={play.game.races} onShare={(r) => send({ race: standings({ mine: r.mine, hare: r.hare, weekday: 6, hour: 24, from: raceFrom(play.game, r.week) }), name: play.name, when: tr('Week of {day}', { day: weekDay(r.week) }), over: true })} /> : null}
          <Text style={[t.caption, styles.note, { color: c.textMuted }]}>{tr('Everything here stays on your phone. The others are animals, not people.')}</Text>
        </ScrollView>
      </KeyboardRoom>
      <BadgeSheet id={badge} play={play} onClose={() => setBadge(null)} />
      {layer}
    </ScreenBackground>
  );
}

/** Everyone, with the first three on a medal. */
function Standings({ play }: { play: PlayNow }) {
  const { c, t } = useTheme();
  // On a narrow phone the pictures give way to the names.
  const narrow = useWindowDimensions().width < 350;
  return (
    <GlassCard padded={false} style={styles.list}>
      {play.race.map((r, i) => {
        const mine = r.id === 'me';
        const line = r.id === 'me' ? tr('That’s you') : r.id === 'ghost' ? tr('This far at this moment') : rivalLine(r.id, play.mood);
        return (
          <View
            key={r.id}
            accessible
            accessibilityLabel={`${placeWord(r.place)}. ${runnerName(r.id, play.name)}, ${shellsWord(r.shells)}. ${line}`}
            style={[styles.runner, narrow && { gap: 6 }, i > 0 && !mine && play.race[i - 1]!.id !== 'me' && { borderTopWidth: 2, borderTopColor: c.hairline }, mine && { backgroundColor: c.accentTint, borderColor: c.accentBorder, borderWidth: 2, borderRadius: 18, marginHorizontal: -6, paddingHorizontal: 6 }]}
          >
            <View style={[styles.place, narrow && { width: 26 }]}>
              {r.place <= 3 ? <Thing name={r.place === 1 ? 'gold' : r.place === 2 ? 'silver' : 'bronze'} size={narrow ? 26 : 32} /> : <Text style={[t.heading, { color: c.textSecondary }]}>{r.place}</Text>}
            </View>
            <Avatar id={r.id} size={narrow ? 34 : 42} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={[t.bodyMedium, { fontSize: 16, lineHeight: 21, color: c.textPrimary }]}>{runnerName(r.id, play.name)}</Text>
              <Text numberOfLines={1} style={[t.caption, { color: c.textSecondary }]}>{line}</Text>
            </View>
            <Text style={[t.button, { fontSize: 17, lineHeight: 22, color: c.textPrimary }]}>{r.shells}</Text>
            <Thing name="shell" size={22} />
          </View>
        );
      })}
    </GlassCard>
  );
}

/** What all shells together make of you, and what comes next. */
function Rank({ play }: { play: PlayNow }) {
  const { c, t } = useTheme();
  const { rank, shells } = play;
  return (
    <GlassCard style={{ gap: space.md, backgroundColor: c.goldTint, borderColor: c.goldBorder }}>
      <View style={styles.rank}>
        <Turtle pose="trophy" height={92} skin={RANKS[rank.at]!.skin} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.caption, { fontSize: 14, color: c.goldText }]}>{tr('Rank {n} of {total}', { n: rank.at + 1, total: RANKS.length })}</Text>
          <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>{rankName(rank.id)}</Text>
          <Text style={[t.bodyMedium, { fontSize: 15, color: c.textSecondary }]}>{tr('{shells} in all', { shells: shellsWord(shells) })}</Text>
        </View>
      </View>
      {rank.next ? (
        <View style={{ gap: 6 }}>
          <Bar share={rank.next.share} color={c.gold} track={c.glass} />
          <Text style={[t.caption, { fontSize: 14, color: c.textPrimary }]}>{tr('{shells} to {rank}', { shells: shellsWord(rank.next.left), rank: rankName(rank.next.id) })}</Text>
        </View>
      ) : (
        <Text style={[t.body, { color: c.textPrimary }]}>{tr('Higher than this there is nothing. Well done!')}</Text>
      )}
    </GlassCard>
  );
}

/** A shell for each rank, to put on the turtle, and what he is called. */
function Wardrobe({ play }: { play: PlayNow }) {
  const { c, t } = useTheme();
  const on = useSkin();
  const [name, setName] = useState(play.name);
  const wear = useGame((s) => s.wear);
  const rename = useGame((s) => s.rename);
  return (
    <View style={{ gap: space.md }}>
      <Part title={tr('His shell')} />
      <GlassCard padded={false} style={{ paddingVertical: space.md, gap: space.md }}>
        <View style={styles.dress}>
          <Turtle pose="peek" height={150} move="idle" />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[t.caption, { fontSize: 14, color: c.textSecondary }]}>{tr('His name')}</Text>
            <View style={[styles.name, { borderColor: c.glassBorder, backgroundColor: c.glassSoft }]}>
              <TextInput
                value={name}
                onChangeText={setName}
                onBlur={() => void rename(name).then(() => setName(useGame.getState().name))}
                onSubmitEditing={() => void rename(name)}
                maxLength={NAME_MAX}
                returnKeyType="done"
                accessibilityLabel={tr('His name')}
                style={[t.heading, { flex: 1, fontSize: 20, lineHeight: 26, paddingVertical: 0, minHeight: 46, color: c.textPrimary }]}
              />
              <Icon name="pen" size={18} color={c.textMuted} strokeWidth={2.2} />
            </View>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Wears {shell}', { shell: skinName(on) })}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.shells}>
          {RANKS.map((r, i) => {
            const open = i <= play.rank.at;
            const worn = on === r.skin;
            return (
              <Pressable
                key={r.skin}
                accessibilityRole="button"
                accessibilityState={{ selected: worn, disabled: !open }}
                accessibilityLabel={open ? skinName(r.skin) : tr('{shell}, from the rank {rank}', { shell: skinName(r.skin), rank: rankName(r.id) })}
                disabled={!open}
                onPress={() => {
                  thud();
                  void wear(r.skin);
                }}
                style={[styles.shell, { backgroundColor: worn ? c.accentTint : c.glassSoft, borderColor: worn ? c.accent : c.glassBorder }]}
              >
                <Shell skin={r.skin} off={!open} />
                <View style={styles.under}>
                  {open ? null : <Icon name="lock" size={12} color={c.textMuted} strokeWidth={2.6} />}
                  <Text numberOfLines={1} style={[t.caption, { fontSize: 12, lineHeight: 16, color: open ? c.textPrimary : c.textMuted }]}>{open ? skinName(r.skin) : rankName(r.id)}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </GlassCard>
    </View>
  );
}

const Shell = ({ skin, off }: { skin: SkinId; off: boolean }) => <Thing name="shield" size={58} skin={skin} style={{ opacity: off ? 0.28 : 1 }} />;

const TIER: Record<Tier, 'bronze' | 'silver' | 'gold'> = { 1: 'bronze', 2: 'silver', 3: 'gold' };

function Badge({ id, count, onPress }: { id: BadgeId; count: number; onPress: () => void }) {
  const { c, t } = useTheme();
  const tier = tierOf(id, count);
  const { thing, tone } = BADGE_LOOK[id];
  const look = toneOf(c, tone);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${badgeName(id)}. ${tier === 0 ? tr('Not won yet') : tier === 1 ? tr('A bronze prize') : tier === 2 ? tr('A silver prize') : tr('A gold prize')}`}
      onPress={onPress}
      style={({ pressed }) => [styles.badge, { backgroundColor: tier ? look.tint : c.glass, borderColor: tier ? look.border : c.glassBorder, opacity: pressed ? 0.7 : 1 }]}
    >
      <View>
        <Thing name={thing} size={56} style={{ opacity: tier ? 1 : 0.3 }} />
        {tier ? <Thing name={TIER[tier]} size={28} style={styles.medal} /> : null}
      </View>
      <Text numberOfLines={2} style={[t.caption, { fontSize: 12.5, lineHeight: 16, textAlign: 'center', color: tier ? c.textPrimary : c.textSecondary }]}>{badgeName(id)}</Text>
    </Pressable>
  );
}

/** A prize up close: the three steps, and how far they are. */
function BadgeSheet({ id, play, onClose }: { id: BadgeId | null; play: PlayNow; onClose: () => void }) {
  const { c, t } = useTheme();
  if (!id) return null;
  const { steps } = BADGES.find((b) => b.id === id)!;
  const count = badgeCount(id, play.game);
  const tier = tierOf(id, count);
  return (
    <BottomSheet visible onClose={onClose} footer={<PrimaryButton label={tr('Got it')} onPress={onClose} />}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Thing name={BADGE_LOOK[id].thing} size={110} style={{ opacity: tier ? 1 : 0.45 }} />
        <Text accessibilityRole="header" style={[t.display, { textAlign: 'center', color: c.textPrimary }]}>{badgeName(id)}</Text>
      </View>
      {steps.map((n, i) => {
        const won = count >= n;
        return (
          <View key={n} style={[styles.step, { backgroundColor: won ? c.goldTint : c.glass, borderColor: won ? c.goldBorder : c.glassBorder }]}>
            <Thing name={TIER[(i + 1) as Tier]} size={42} style={{ opacity: won ? 1 : 0.35 }} />
            <View style={{ flex: 1, gap: 5 }}>
              <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 20, color: c.textPrimary }]}>{badgeGoal(id, n)}</Text>
              {won ? <Text style={[t.caption, { color: c.goldText }]}>{tr('Won!')}</Text> : <Bar share={count / n} height={10} color={c.gold} />}
            </View>
            <View style={styles.earns}>
              <Text style={[t.button, { fontSize: 14, lineHeight: 19, color: c.textPrimary }]}>{won ? '' : `+${BADGE_SHELLS[(i + 1) as Tier]}`}</Text>
              {won ? <Icon name="check" size={20} color={c.goldText} strokeWidth={3} /> : <Thing name="shell" size={20} />}
            </View>
          </View>
        );
      })}
      <Text style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>{tr('You have {n} now.', { n: count })}</Text>
    </BottomSheet>
  );
}

/** The last races, newest first. */
const weekDay = (key: string) => new Date(`${key}T12:00:00`).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });

function PastRaces({ races, onShare }: { races: Race[]; onShare: (race: Race) => void }) {
  const { c, t } = useTheme();
  return (
    <View style={{ gap: space.md }}>
      <Part title={tr('Earlier races')} />
      <GlassCard padded={false} style={styles.list}>
        {[...races].reverse().slice(0, 5).map((r, i) => (
          <Pressable key={r.week} accessibilityRole="button" accessibilityHint={tr('Share my race')} onPress={() => onShare(r)} style={[styles.runner, i > 0 && { borderTopWidth: 2, borderTopColor: c.hairline }]}>
            <View style={styles.place}>{r.place <= 3 ? <Thing name={r.place === 1 ? 'gold' : r.place === 2 ? 'silver' : 'bronze'} size={32} /> : <Text style={[t.heading, { color: c.textSecondary }]}>{r.place}</Text>}</View>
            <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, color: c.textPrimary }]}>{tr('Week of {day}', { day: weekDay(r.week) })}</Text>
            <Text style={[t.button, { fontSize: 16, color: c.textPrimary }]}>{r.mine}</Text>
            <Thing name="shell" size={20} />
            <Icon name="share" size={18} color={c.textSecondary} strokeWidth={2.2} />
          </Pressable>
        ))}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  share: { minHeight: 50, paddingHorizontal: space.base, borderRadius: 18, borderWidth: 2, borderBottomWidth: 5, flexDirection: 'row', alignItems: 'center', gap: 6 },
  list: { paddingHorizontal: space.md, paddingVertical: 4 },
  runner: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 8 },
  place: { width: 34, alignItems: 'center' },
  rank: { flexDirection: 'row', alignItems: 'center', gap: space.base },
  dress: { flexDirection: 'row', alignItems: 'center', gap: space.base, paddingHorizontal: space.base },
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 2, borderRadius: 16, paddingHorizontal: space.md, minHeight: MIN_TOUCH },
  shells: { gap: space.sm, paddingHorizontal: space.base },
  shell: { width: 92, minHeight: 100, borderRadius: 20, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  under: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  badge: { width: '31.5%', flexGrow: 1, minHeight: 118, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6 },
  medal: { position: 'absolute', right: -12, bottom: -4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 20, borderWidth: 2, padding: space.md },
  earns: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  note: { textAlign: 'center' },
});
