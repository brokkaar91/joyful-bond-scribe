import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Bar, BottomSheet, GlassButton, PrimaryButton, Reveal, thud, useCountUp } from '@/components';
import { tr, trCount } from '@/i18n';
import { space, useTheme } from '@/theme';
import { Thing, Turtle } from '@/turtle';

import { RANKS, rankOf, type News } from './rules';
import { useGame } from './store';
import { BADGE_LOOK, badgeName, placeWord, rankName, shellsWord } from './words';

/**
 * The first time they open the app on a new day: what yesterday brought, once.
 * A day that went wrong is told as kindly as one that went right.
 */
export default function MorningSheet() {
  const news = useGame((s) => s.news);
  const seen = useGame((s) => s.seen);
  const shells = useGame((s) => s.game?.shells ?? 0);
  if (!news) return null;
  return <Morning key={news.day} news={news} shells={shells} onDone={() => void seen()} />;
}

function Morning({ news, shells, onDone }: { news: News; shells: number; onDone: () => void }) {
  const { c, t } = useTheme();
  const { score, streak, rank, badges, race } = news;
  const earned = useCountUp(news.shells, true, 500, 900);
  const up = rank.after > rank.before;
  const good = news.mark === 'kept';
  const title =
    news.mark === 'kept' ? tr('Yesterday worked out!') : news.mark === 'half' ? tr('Yesterday was a hard one') : news.mark === 'empty' ? tr('Yesterday, the hare won') : race ? tr('The race is over!') : tr('Good morning!');
  const line =
    news.mark === 'kept'
      ? tr('You kept to your agreement. That is worth a lot of shells.')
      : news.mark === 'half'
        ? tr('You took a little more than agreed. It still counts, and your row of days waits for you.')
        : news.mark === 'empty'
          ? streak.saved
            ? tr('Your spare shield caught it: your row of days goes on.')
            : tr('Happens to everyone. Today you start with all your minutes.')
          : tr('This is what you brought in.');
  const rows: [string, number][] = [
    [tr('Kept to your agreement'), news.mark === 'half' ? 0 : score.kept],
    [tr('Half a day is a day too'), news.mark === 'half' ? score.kept : 0],
    [tr('Minutes left over'), score.spare],
    [tr('Chose something else'), score.walked],
    [tr('Turtle mode'), score.shield],
    [tr('Quests'), score.quests],
    [tr('Days before, and prizes'), news.shells - score.total],
  ];
  const next = rankOf(shells).next;
  return (
    <BottomSheet
      visible
      onClose={onDone}
      onLeave={() => undefined}
      footer={
        <View style={{ gap: space.sm }}>
          <PrimaryButton
            label={up ? tr('Put on my new shell') : tr('On to today')}
            onPress={() => {
              thud();
              if (up) void useGame.getState().wear(RANKS[rank.after]!.skin);
              onDone();
            }}
          />
          {race ? <GlassButton label={tr('See the new race')} onPress={() => { onDone(); router.navigate('/race'); }} /> : null}
        </View>
      }
    >
      <View style={styles.top}>
        <Turtle pose={up ? 'trophy' : good ? 'joy' : news.mark === null ? 'hello' : 'oops'} height={150} move="hop" {...(up ? { skin: RANKS[rank.after]!.skin } : {})} />
        <Text accessibilityRole="header" style={[t.display, { textAlign: 'center', color: c.textPrimary }]}>{title}</Text>
        <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{line}</Text>
      </View>

      <Reveal play kind="pop" delay={450} style={[styles.earned, { backgroundColor: c.goldTint, borderColor: c.goldBorder }]}>
        <Thing name="shell" size={46} />
        <Text accessibilityLabel={shellsWord(news.shells)} style={[t.numeric, { color: c.textPrimary }]}>{`+${earned}`}</Text>
      </Reveal>
      <View style={{ gap: 4 }}>
        {rows.filter(([, n]) => n > 0).map(([label, n], i) => (
          <Reveal key={label} play delay={650 + i * 90} style={styles.line}>
            <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>{label}</Text>
            <Text style={[t.bodyMedium, { fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{`+${n}`}</Text>
          </Reveal>
        ))}
      </View>

      {streak.after > streak.before || streak.spare ? (
        <Reveal play delay={900} style={[styles.box, { backgroundColor: c.coralTint, borderColor: c.coralBorder }]}>
          <Thing name="flame" size={42} />
          <View style={{ flex: 1 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{trCount(streak.after, '{n} day in a row', '{n} days in a row')}</Text>
            {streak.spare ? <Text style={[t.caption, { color: c.textSecondary }]}>{tr('And a spare shield for a hard day.')}</Text> : null}
          </View>
          {streak.spare ? <Thing name="spare" size={42} /> : null}
        </Reveal>
      ) : null}

      {race ? (
        <Reveal play delay={1000} style={[styles.box, { backgroundColor: c.skyTint, borderColor: c.skyBorder }]}>
          <Thing name={race.place === 1 ? 'gold' : race.place === 2 ? 'silver' : race.place === 3 ? 'bronze' : 'flag'} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('You came {place} last week', { place: placeWord(race.place) })}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>{race.mine >= race.hare ? tr('Faster than the hare! With {shells}.', { shells: shellsWord(race.mine) }) : tr('With {shells}. Today everyone starts at zero again.', { shells: shellsWord(race.mine) })}</Text>
          </View>
        </Reveal>
      ) : null}

      {badges.map((b) => (
        <Reveal key={`${b.id}${b.tier}`} play delay={1100} style={[styles.box, { backgroundColor: c.goldTint, borderColor: c.goldBorder }]}>
          <Thing name={BADGE_LOOK[b.id].thing} size={42} />
          <View style={{ flex: 1 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{badgeName(b.id)}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>{b.tier === 1 ? tr('A bronze prize') : b.tier === 2 ? tr('A silver prize') : tr('A gold prize')}</Text>
          </View>
          <Thing name={b.tier === 1 ? 'bronze' : b.tier === 2 ? 'silver' : 'gold'} size={42} />
        </Reveal>
      ))}

      {up ? (
        <Reveal play delay={1200} style={[styles.box, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
          <Thing name="crown" size={42} />
          <View style={{ flex: 1 }}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('You are a {rank} now', { rank: rankName(RANKS[rank.after]!.id) })}</Text>
            <Text style={[t.caption, { color: c.textSecondary }]}>{tr('A new shell comes with it.')}</Text>
          </View>
        </Reveal>
      ) : next ? (
        <View style={{ gap: 6 }}>
          <Bar share={next.share} delay={1200} />
          <Text style={[t.caption, { textAlign: 'center', color: c.textSecondary }]}>{tr('{shells} to {rank}', { shells: shellsWord(next.left), rank: rankName(next.id) })}</Text>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: 6 },
  earned: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: 24, borderWidth: 2, paddingHorizontal: space.lg, paddingVertical: space.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  box: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 20, borderWidth: 2, padding: space.md },
});
