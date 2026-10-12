import React from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

import { dayKey } from '@/lib/day';
import {
  detoxPhase,
  dotFor,
  ranking,
  shiftDay,
  streak,
  weekDays,
  weekScores,
  weekStartOf,
  type BadgeId,
  type DetoxMember,
  type DetoxPhase,
  type Dot,
  type Wager,
} from '@/lib/detox';
import { weekdayLetter } from '@/lib/format';
import type { DetoxError, LeagueView } from '@/services/detox';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

import GlassCard from './GlassCard';
import Icon from './Icon';
import { ShareFooter, ShareHeader } from './WeekStorySlides';

/**
 * The pieces of Detox Together that several screens share
 * (docs/DECISIONS.md, 2026-10-12). Warm, playful, never shaming: over the
 * goal is "bent", never "failed", and nothing here ever shows minutes or apps.
 */

const MINT = '#34D399';
const AMBER = '#F3B37A';

/** "Day 3 of 7", "Keeping it", or "Starts tomorrow". */
export function phaseLabel(phase: DetoxPhase): string {
  if (phase.kind === 'waiting') return tr('Starts tomorrow');
  if (phase.kind === 'keeping') return tr('Keeping it');
  return tr('Day {n} of 7', { n: phase.n });
}

/** The words for a dot, for TalkBack and the legend. */
export function dotLabel(dot: Dot | null): string {
  switch (dot) {
    case 'kept':
      return tr('kept');
    case 'bent':
      return tr('bent');
    case 'running':
      return tr('today');
    case 'resting':
      return tr('resting');
    default:
      return tr('not yet');
  }
}

export const BADGE_META: Record<BadgeId, { title: () => string; emoji: string }> = {
  'first-kept': { title: () => tr('First day kept'), emoji: '🌱' },
  'seven-of-seven': { title: () => tr('7 of 7'), emoji: '🏅' },
  'group-day': { title: () => tr('Group day'), emoji: '🤝' },
  'group-three': { title: () => tr('3 group days in a row'), emoji: '🔥' },
  'night-owl': { title: () => tr('Night owl tamed'), emoji: '🦉' },
  comeback: { title: () => tr('Comeback'), emoji: '💫' },
};

/** "Last place buys the coffee." */
export function wagerSentence(w: Wager): string {
  return w.place === 'last' ? tr('Last place {does}.', { does: w.does }) : tr('First place {does}.', { does: w.does });
}

/** The pause line: "Sanne and Joris are keeping it up today." Null when nobody is. */
export function keepingItUpLine(names: string[]): string | null {
  if (names.length === 0) return null;
  if (names.length === 1) return tr('{name} is keeping it up today.', { name: names[0] });
  if (names.length === 2) return tr('{a} and {b} are keeping it up today.', { a: names[0], b: names[1] });
  return tr('{a}, {b} and {n} more are keeping it up today.', { a: names[0], b: names[1], n: names.length - 2 });
}

/** One dot. Kept is full mint, bent a soft amber ring, today an outline, resting faint. */
export function DotView({ dot, size = 14 }: { dot: Dot | null; size?: number }) {
  const { c } = useTheme();
  const base = { width: size, height: size, borderRadius: size / 2 };
  if (dot === 'kept') return <View style={[base, { backgroundColor: MINT }]} />;
  if (dot === 'bent') return <View style={[base, { borderWidth: 2, borderColor: AMBER, backgroundColor: 'rgba(243,179,122,0.18)' }]} />;
  if (dot === 'running') return <View style={[base, { borderWidth: 2, borderColor: c.textSecondary }]} />;
  if (dot === 'resting') return <View style={[base, { backgroundColor: 'rgba(255,255,255,0.12)' }]} />;
  return <View style={[base, { backgroundColor: 'rgba(255,255,255,0.05)' }]} />;
}

/** This week's seven dots for one person, Monday to Sunday. */
export function WeekDots({ member, today, size = 14, letters = false }: { member: DetoxMember; today: string; size?: number; letters?: boolean }) {
  const { c, t } = useTheme();
  const days = weekDays(weekStartOf(today));
  const dots = days.map((d) => dotFor(member, d, today));
  return (
    <View
      accessible
      accessibilityLabel={days.map((d, i) => `${weekdayLetter(new Date(`${d}T12:00:00`).getDay())}: ${dotLabel(dots[i] ?? null)}`).join(', ')}
      style={styles.dots}
    >
      {days.map((d, i) => (
        <View key={d} style={{ alignItems: 'center', gap: 3 }}>
          <DotView dot={dots[i] ?? null} size={size} />
          {letters ? <Text style={[t.caption, { fontSize: 10, color: c.textMuted }]}>{weekdayLetter(new Date(`${d}T12:00:00`).getDay())}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** The league on Today: its name, your place this week, and today's dots. Only with the flag on. */
export function LeagueTodayCard({ league }: { league: LeagueView }) {
  const { c, t } = useTheme();
  const today = dayKey(new Date());
  const ranked = ranking(weekScores(league.members, weekStartOf(today), today));
  const me = ranked.find((s) => s.id === league.you);
  const keeping = league.members.filter((m) => m.results[shiftDay(today, -1)] === 'kept').length;
  const fresh = ranked.every((s) => s.points === 0);
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push('/detox')} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <GlassCard style={[styles.card, { borderColor: 'rgba(52,211,153,0.35)' }]}>
        <View style={styles.between}>
          <Text style={[t.label, { color: MINT }]}>{tr('Detox Together')}</Text>
          <Icon name="chev" size={14} color={c.textSecondary} />
        </View>
        <Text style={[t.heading, { color: c.textPrimary }]}>{league.name}</Text>
        <Text style={[t.caption, { color: c.textSecondary }]}>
          {fresh ? tr('A new week: everyone at zero') : me ? tr('You’re number {place} this week · {points} points', { place: me.place, points: me.points }) : ''}
          {keeping > 0 ? ` · ${trCount(keeping, '{n} kept it yesterday', '{n} kept it yesterday')}` : ''}
        </Text>
        <View style={{ gap: 6 }}>
          {league.members.slice(0, 6).map((m) => (
            <View key={m.id} style={styles.between}>
              <Text numberOfLines={1} style={[t.caption, { flex: 1, color: m.id === league.you ? c.textPrimary : c.textSecondary }]}>{m.name}</Text>
              <WeekDots member={m} today={today} size={10} />
            </View>
          ))}
        </View>
      </GlassCard>
    </Pressable>
  );
}

/** On Today when you are in no league: an invitation, never a nag. "Not now" hides it; Settings keeps the way in. */
export function DetoxStartCard({ onHide }: { onHide: () => void }) {
  const { c, t } = useTheme();
  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(52,211,153,0.35)' }]}>
      <Text style={[t.label, { color: MINT }]}>{tr('Detox Together')}</Text>
      <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Seven days less phone, with friends')}</Text>
      <Text style={[t.caption, { color: c.textSecondary }]}>
        {tr('Each on your own goal. Your league sees your days kept, never your minutes or apps.')}
      </Text>
      <View style={styles.between}>
        <Pressable accessibilityRole="button" onPress={onHide} style={styles.textBtn}>
          <Text style={[t.button, { fontSize: 14, color: c.textSecondary }]}>{tr('Not now')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/detox/start')} style={styles.textBtn}>
          <Text style={[t.button, { fontSize: 14, color: c.link }]}>{tr('Start a detox')}</Text>
        </Pressable>
      </View>
    </GlassCard>
  );
}

/** A person's row in the league: name, day, dots, points, streak, a wave. */
export function MemberRow(props: {
  member: DetoxMember;
  members: DetoxMember[];
  me: boolean;
  today: string;
  place: number;
  points: number;
  crowned: boolean;
  waved: boolean;
  onWave?: () => void;
}) {
  const { c, t } = useTheme();
  const { member, today } = props;
  const s = streak(member, today);
  return (
    <View style={[styles.member, { borderTopColor: c.hairline }]}>
      <View style={styles.between}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={[t.heading, { color: c.textPrimary }]}>
            {props.place > 0 ? `${props.place}. ` : ''}
            {member.name}
            {props.crowned ? ' 👑' : ''}
            {props.me ? <Text style={{ color: c.textMuted, fontWeight: '400' }}>{`  ${tr('you')}`}</Text> : null}
          </Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {phaseLabel(detoxPhase(member, today))}
            {s.days > 0 ? ` · 🔥 ${trCount(s.days, '{n} day', '{n} days')}` : ''}
          </Text>
        </View>
        <Text style={[t.numeric, { fontSize: 22, color: c.textPrimary }]} accessibilityLabel={trCount(props.points, '{n} point', '{n} points')}>
          {props.points}
        </Text>
      </View>
      <View style={styles.between}>
        <WeekDots member={member} today={today} />
        {!props.me && props.onWave ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Wave at {name}', { name: member.name })}
            accessibilityState={{ disabled: props.waved }}
            disabled={props.waved}
            onPress={props.onWave}
            style={[styles.wave, { borderColor: c.glassBorder, opacity: props.waved ? 0.5 : 1 }]}
          >
            <Text style={[t.button, { fontSize: 14, color: c.textPrimary }]}>{props.waved ? tr('Waved') : `👋 ${tr('Wave')}`}</Text>
          </Pressable>
        ) : null}
      </View>
      {member.why ? <Text style={[t.caption, { fontStyle: 'italic', color: c.textMuted }]}>“{member.why}”</Text> : null}
    </View>
  );
}

/** A shareable card: the share header and Play footer of the weekly story, around any content. */
export function DetoxShareCard({ range, children }: { range: string; children: React.ReactNode }) {
  return (
    <View style={styles.share}>
      <ShareHeader range={range} />
      <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>{children}</View>
      <ShareFooter />
    </View>
  );
}

/** Share a drawn card as an image through Android's share menu; the text if that cannot be done. Never sent by itself. */
export async function shareCard(ref: React.RefObject<View | null>, fallback: string, title: string): Promise<void> {
  try {
    if (Platform.OS === 'web' || !ref.current) throw new Error('no image');
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile', width: 1080, height: 1920 });
    if (!(await Sharing.isAvailableAsync())) throw new Error('no sharing');
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title });
  } catch {
    await Share.share({ message: fallback }).catch(() => undefined);
  }
}

/** Shown when the server says no, in plain words. */
export function detoxErrorText(error: DetoxError): string {
  switch (error) {
    case 'too-young':
      return tr('Detox Together is for 16 and over.');
    case 'invalid-name':
      return tr('Pick a name your friends will know you by.');
    case 'full':
      return tr('This league is full: six is the most.');
    case 'no-league':
      return tr('That league doesn’t exist any more. Ask your friend for a new link.');
    case 'no-money':
      return tr('Keep it to something you do, like buying the coffee. Never money.');
    default:
      return tr('ScreenLimit can’t reach its server right now. Try again in a moment.');
  }
}


/** A labelled text field, as on the Detox Together screens. */
export function DetoxField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  max: number;
  keyboard?: 'default' | 'number-pad';
}) {
  const { c, t } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        value={props.value}
        onChangeText={(v) => props.onChange(v.slice(0, props.max))}
        placeholder={props.placeholder}
        placeholderTextColor={c.textMuted}
        keyboardType={props.keyboard ?? 'default'}
        maxLength={props.max}
        style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: MIN_TOUCH, borderWidth: 1, borderRadius: 14, paddingHorizontal: space.md },
  card: { gap: space.sm, borderRadius: 24 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  dots: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  member: { gap: space.sm, paddingVertical: space.md, borderTopWidth: 1 },
  wave: { minHeight: MIN_TOUCH - 8, minWidth: MIN_TOUCH, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  textBtn: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  share: { width: 360, height: 640, padding: 24, gap: space.lg, backgroundColor: '#0B1D2E' },
});
