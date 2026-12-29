import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CARD_H, CARD_W } from '@/components/ShareCard';
import { ShareFooter, ShareHeader } from '@/components/WeekStorySlides';
import { tr } from '@/i18n';
import { useTheme } from '@/theme';
import { day as DAY } from '@/theme/colors';
import { Thing, Turtle } from '@/turtle';

import { Avatar } from './parts';
import type { Runner } from './rules';
import { placeWord, runnerName } from './words';

/** What the picture is about: this week so far, or a race that is over. */
export type SharedRace = { race: readonly Runner[]; name: string; when: string; over: boolean };

/** Without yourself of last week: nobody else knows who that is. */
const field = (race: readonly Runner[]): Runner[] => race.filter((r) => r.id !== 'ghost').map((r, i) => ({ ...r, place: i + 1 }));

/** The line on top. Dry, and never sour about a bad week. */
export function raceLine({ race, over }: Pick<SharedRace, 'race' | 'over'>): string {
  const all = field(race);
  const place = all.find((r) => r.id === 'me')!.place;
  const hare = all.find((r) => r.id === 'hare')!.place;
  if (place === 1) return over ? tr('I won. Slowly.') : tr('I’m winning. Slowly.');
  if (place < hare) return over ? tr('Faster than the hare.') : tr('The hare is behind me.');
  return tr('{place}. No rush.', { place: placeWord(place) });
}

/** Your race as a picture for a Story: animals and shells, never an app or a minute. Always by day. */
export default function RaceCard({ race, name, when, over }: SharedRace) {
  const { t } = useTheme();
  const all = field(race);
  const me = all.find((r) => r.id === 'me')!;
  // Five of them, and always you: at the back of the race the last one makes room.
  const shown = me.place <= 5 ? all.slice(0, 5) : [...all.slice(0, 4), me];
  return (
    <View style={styles.card}>
      <View style={styles.cloud} />
      <ShareHeader range={when} />
      <Text style={[t.display, styles.line, { color: DAY.textPrimary }]}>{raceLine({ race, over })}</Text>
      <View style={styles.beach}>
        <View style={styles.sea} />
        <View style={styles.sand} />
        <View style={styles.sun} />
        <View style={styles.hare}><Turtle pose={over ? 'hareSleep' : 'hareRun'} height={78} skin="classic" /></View>
        <View style={styles.him}><Turtle pose={over && me.place <= 3 ? 'trophy' : 'run'} height={158} /></View>
      </View>
      <View style={styles.list}>
        {shown.map((r) => {
          const mine = r.id === 'me';
          return (
            <View key={r.id} style={[styles.runner, mine && styles.mine]}>
              <View style={styles.place}>{r.place <= 3 ? <Thing name={r.place === 1 ? 'gold' : r.place === 2 ? 'silver' : 'bronze'} size={26} /> : <Text style={[t.heading, { fontSize: 16, color: DAY.textSecondary }]}>{r.place}</Text>}</View>
              <Avatar id={r.id} size={32} byDay />
              <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: DAY.textPrimary }]}>{runnerName(r.id, name)}</Text>
              <Text style={[t.button, { fontSize: 15, lineHeight: 20, color: DAY.textPrimary }]}>{r.shells}</Text>
              <Thing name="shell" size={18} />
            </View>
          );
        })}
      </View>
      <View style={{ flex: 1 }} />
      <ShareFooter />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_W, height: CARD_H, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 14, gap: 12, overflow: 'hidden', backgroundColor: DAY.bg },
  cloud: { position: 'absolute', top: -60, right: -70, width: 240, height: 150, borderRadius: 90, backgroundColor: DAY.halo },
  line: { fontSize: 32, lineHeight: 37 },
  beach: { height: 184, borderRadius: 26, borderWidth: 2, borderColor: DAY.glassBorder, overflow: 'hidden', backgroundColor: '#D7F3FB' },
  sea: { position: 'absolute', left: 0, right: 0, top: 54, height: 40, backgroundColor: '#8FDDE4' },
  sand: { position: 'absolute', left: 0, right: 0, top: 84, bottom: 0, backgroundColor: '#FBE3B4' },
  sun: { position: 'absolute', right: 26, top: 16, width: 34, height: 34, borderRadius: 17, backgroundColor: DAY.gold },
  him: { position: 'absolute', left: 22, bottom: 8 },
  hare: { position: 'absolute', right: 34, bottom: 34 },
  list: { gap: 4, borderRadius: 22, borderWidth: 2, borderColor: DAY.glassBorder, backgroundColor: DAY.glass, padding: 8 },
  runner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, paddingVertical: 4, borderRadius: 14 },
  mine: { backgroundColor: DAY.accentTint },
  place: { width: 28, alignItems: 'center' },
});
