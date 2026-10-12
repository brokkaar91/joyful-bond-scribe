import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dateLocale, tr, trCount } from '@/i18n';
import { appName } from '@/lib/appName';
import { formatDuration } from '@/lib/format';
import {
  PACT_CLOSE_HOURS,
  PACT_LIMIT_STOPS,
  PACT_REASONS,
  hourPhrase,
  pactPieces,
  pactSentence,
  reasonPhrase,
  type Pact,
  type PactPart,
} from '@/lib/pact';
import { pactWeekDays, type PactWeekDay } from '@/services/pact';
import { usePact } from '@/store/pact';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { GlassButton, PrimaryButton, TextButton } from './Buttons';
import { DurationSlider } from './DurationSlider';
import GlassCard from './GlassCard';
import Icon from './Icon';

const MINT = '#6EE7B7';
const AMBER = '#F3B37A';

/** The labels of the pact's apps, the way the rest of the app names them. */
export function usePactAppLabels(pact: Pact | null): string[] {
  const apps = useUsage((s) => s.apps);
  if (!pact) return [];
  return pact.apps.map((p) => appName(p, apps.find((a) => a.package === p)?.label));
}

/**
 * The pact as one sentence (PA1). With `onEdit`, the four parts are underlined
 * and tappable: which apps, how long, from what time, and why.
 */
export function PactSentence({ pact, size = 21, onEdit }: { pact: Pact; size?: number; onEdit?: (part: PactPart) => void }) {
  const { c, t } = useTheme();
  const labels = usePactAppLabels(pact);
  const pieces = pactPieces(pact, labels);
  return (
    <Text
      accessibilityRole="text"
      style={[t.title, { fontSize: size, lineHeight: Math.round(size * 1.45), color: c.textPrimary, fontWeight: '700' }]}
    >
      {pieces.map((p, i) =>
        p.part ? (
          <Text
            key={i}
            accessibilityRole={onEdit ? 'button' : undefined}
            accessibilityHint={onEdit ? tr('Tap to change') : undefined}
            onPress={onEdit ? () => onEdit(p.part!) : undefined}
            style={{ color: MINT, textDecorationLine: onEdit ? 'underline' : 'none' }}
          >
            {p.text}
          </Text>
        ) : (
          <Text key={i}>{p.text}</Text>
        ),
      )}
    </Text>
  );
}

/** The choices for one part of the sentence, in a sheet. */
export function PactPartSheet({
  part,
  pact,
  onChange,
  onClose,
}: {
  part: PactPart | null;
  pact: Pact;
  onChange: (next: Pact) => void;
  onClose: () => void;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const apps = useUsage((s) => s.apps).filter((a) => a.selected && a.category === 'scroll');

  const title =
    part === 'apps' ? tr('Which apps?') : part === 'limit' ? tr('How long a day, together?') : part === 'time' ? tr('Closed from what time?') : tr('So I can…');

  const chip = (label: string, on: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: on ? c.textPrimary : 'transparent', borderColor: on ? c.textPrimary : 'rgba(255,255,255,0.2)' }]}
    >
      <Text style={[t.button, { fontSize: 14, color: on ? c.textOnAccent : c.textPrimary }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible={part !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.handle} />
        <Text accessibilityRole="header" style={[t.title, { fontSize: 22, color: c.textPrimary }]}>{title}</Text>
        <ScrollView contentContainerStyle={{ gap: space.md }} style={{ maxHeight: 420 }}>
          {part === 'apps' ? (
            apps.length === 0 ? (
              <Text style={[t.body, { color: c.textSecondary }]}>{tr('Choose your apps first, in Settings → Apps.')}</Text>
            ) : (
              apps.map((a) => {
                const on = pact.apps.includes(a.package);
                const next = on ? pact.apps.filter((p) => p !== a.package) : [...pact.apps, a.package];
                return (
                  <Pressable
                    key={a.package}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    onPress={() => next.length > 0 && onChange({ ...pact, apps: next })}
                    style={styles.appRow}
                  >
                    <Text style={[t.bodyMedium, { flex: 1, color: c.textPrimary }]}>{appName(a.package, a.label)}</Text>
                    <View style={[styles.box, on ? { backgroundColor: c.accent, borderColor: c.accent } : { borderColor: 'rgba(255,255,255,0.3)' }]}>
                      {on ? <Icon name="check" size={14} color={c.textOnAccent} strokeWidth={3} /> : null}
                    </View>
                  </Pressable>
                );
              })
            )
          ) : null}
          {part === 'limit' ? (
            <DurationSlider
              label={tr('How long a day, together?')}
              value={pact.dailyLimitMin}
              stops={PACT_LIMIT_STOPS}
              ticks={[15, 60, 120, 240]}
              size={36}
              onChange={(m) => onChange({ ...pact, dailyLimitMin: m })}
            />
          ) : null}
          {part === 'time' ? (
            <View style={styles.chips}>
              {PACT_CLOSE_HOURS.map((h) => chip(hourPhrase(h), pact.closedFrom === h, () => onChange({ ...pact, closedFrom: h })))}
              {chip(tr('No evening part'), pact.closedFrom === null, () => onChange({ ...pact, closedFrom: null }))}
            </View>
          ) : null}
          {part === 'reason' ? (
            <View style={styles.chips}>{PACT_REASONS.map((r) => chip(reasonPhrase(r), pact.reason === r, () => onChange({ ...pact, reason: r })))}</View>
          ) : null}
        </ScrollView>
        <PrimaryButton label={tr('Done')} onPress={onClose} />
      </View>
    </Modal>
  );
}

const DOT_COLORS = { kept: '#34D399', bent: 'rgba(243,179,122,0.85)' } as const;

/** One dot per day: kept, bent, still open, or before the pact. */
function Dots({ days, onPick }: { days: PactWeekDay[]; onPick: (d: PactWeekDay) => void }) {
  const { c, t } = useTheme();
  return (
    <View style={styles.dots}>
      {days.map((d) => {
        const state = d.verdict?.state ?? null;
        const initial = d.date.toLocaleDateString(dateLocale(), { weekday: 'narrow' });
        const label = !d.signed
          ? tr('{day}: before your pact', { day: d.date.toLocaleDateString(dateLocale(), { weekday: 'long' }) })
          : state === 'kept'
            ? tr('{day}: kept', { day: d.date.toLocaleDateString(dateLocale(), { weekday: 'long' }) })
            : state === 'bent'
              ? tr('{day}: bent', { day: d.date.toLocaleDateString(dateLocale(), { weekday: 'long' }) })
              : tr('{day}: still running', { day: d.date.toLocaleDateString(dateLocale(), { weekday: 'long' }) });
        return (
          <Pressable
            key={d.key}
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={!d.signed}
            onPress={() => onPick(d)}
            style={styles.dotCol}
          >
            <View
              style={[
                styles.dot,
                state === 'kept' || state === 'bent'
                  ? { backgroundColor: DOT_COLORS[state] }
                  : d.signed
                    ? { borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)' }
                    : { backgroundColor: 'rgba(255,255,255,0.08)' },
              ]}
            >
              {state === 'kept' ? <Icon name="check" size={15} color="#06231A" strokeWidth={3} /> : null}
            </View>
            <Text style={[t.caption, { fontSize: 11, color: d.today ? c.textPrimary : c.textMuted }]}>{initial}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The pact on Today (PA3): the sentence, a dot per day, how many days held.
 * Without a pact, an invitation to make one.
 */
/**
 * The pact on Today. `subtle` (v1, Geoff 2026-10-09: "niet zo voorop … meer
 * subtiel ergens onder") is one quiet line at the bottom of Today: the
 * sentence and how many days held, tapping through to the pact itself.
 */
export function PactCard({ subtle = false }: { subtle?: boolean } = {}) {
  const { c, t } = useTheme();
  const pact = usePact((s) => s.pact);
  const loaded = usePact((s) => s.loaded);
  const labels = usePactAppLabels(pact);
  const [days, setDays] = useState<PactWeekDay[]>([]);
  const [picked, setPicked] = useState<PactWeekDay | null>(null);

  useEffect(() => {
    if (!loaded) void usePact.getState().load();
  }, [loaded]);

  useFocusEffect(
    useCallback(() => {
      if (!pact) return;
      void pactWeekDays(pact).then(setDays).catch(() => setDays([]));
    }, [pact]),
  );

  if (!loaded) return null;

  if (subtle) {
    const kept = days.filter((d) => d.signed && d.verdict?.state === 'kept').length;
    const finished = days.filter((d) => d.signed && d.verdict && d.verdict.state !== 'open').length;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/settings/pact')}
        style={({ pressed }) => [styles.quiet, { borderColor: c.hairline, opacity: pressed ? 0.85 : 1 }]}
      >
        <Icon name="pen" size={16} color={c.textMuted} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.caption, { color: c.textMuted }]}>{pact ? tr('My pact') : tr('Make a pact with yourself')}</Text>
          <Text numberOfLines={2} style={[t.caption, { fontSize: 14, lineHeight: 20, color: c.textSecondary }]}>
            {pact
              ? `${pactSentence(pact, labels)}${finished > 0 ? ` · ${trCount(finished, '{kept} of {n} day kept.', '{kept} of {n} days kept.', { kept })}` : ''}`
              : tr('One sentence in your own words. ScreenLimit holds you to it.')}
          </Text>
        </View>
        <Icon name="chev" size={14} color={c.textMuted} />
      </Pressable>
    );
  }

  if (!pact) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/settings/pact')}
        style={({ pressed }) => [styles.invite, { borderColor: c.accentBorder, backgroundColor: c.glass, opacity: pressed ? 0.85 : 1 }]}
      >
        <Icon name="pen" size={22} color={c.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Make a pact with yourself')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('One sentence in your own words. ScreenLimit holds you to it.')}</Text>
        </View>
        <Icon name="chev" size={16} color={c.textMuted} />
      </Pressable>
    );
  }

  const signed = days.filter((d) => d.signed);
  const finished = signed.filter((d) => d.verdict && d.verdict.state !== 'open');
  const kept = finished.filter((d) => d.verdict?.state === 'kept').length;
  const today = days.find((d) => d.today);

  return (
    <GlassCard style={[styles.card, { borderColor: 'rgba(52,211,153,0.35)' }]}>
      <View style={styles.cardHead}>
        <Text style={[t.label, { color: MINT }]}>{tr('My pact')}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/settings/pact')} hitSlop={12}>
          <Text style={[t.button, { fontSize: 13, color: c.link }]}>{tr('Edit')}</Text>
        </Pressable>
      </View>
      <Text style={[t.heading, { fontSize: 16, lineHeight: 23, color: c.textPrimary }]}>{pactSentence(pact, labels)}</Text>
      {days.length > 0 ? <Dots days={days} onPick={setPicked} /> : null}
      <Text style={[t.caption, { fontSize: 13, lineHeight: 19, color: c.textSecondary }]}>
        {finished.length > 0 ? (
          <Text style={{ color: MINT, fontWeight: '700' }}>
            {trCount(finished.length, '{kept} of {n} day kept.', '{kept} of {n} days kept.', { kept })}{' '}
          </Text>
        ) : null}
        {today?.verdict?.state === 'bent'
          ? tr('Today bent a little. Tomorrow counts just as much.')
          : pact.closedFrom !== null
            ? tr('Tonight counts too: they close at {time}.', { time: hourPhrase(pact.closedFrom) })
            : tr('Today counts too.')}
      </Text>
      <PactDaySheet day={picked} pact={pact} onClose={() => setPicked(null)} />
    </GlassCard>
  );
}

/** One day of the pact (PA3b): which part held, which bent. Never a telling-off. */
function PactDaySheet({ day, pact, onClose }: { day: PactWeekDay | null; pact: Pact; onClose: () => void }) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const v = day?.verdict;
  const row = (ok: boolean | null, title: string, sub: string, value: string) => (
    <View style={styles.dayRow}>
      <View style={[styles.mark, { backgroundColor: ok === false ? 'rgba(243,179,122,0.85)' : ok ? '#34D399' : 'rgba(255,255,255,0.15)' }]}>
        {ok === null ? null : <Icon name={ok === false ? 'alert' : 'check'} size={14} color="#06231A" strokeWidth={3} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{title}</Text>
        <Text style={[t.caption, { color: c.textMuted }]}>{sub}</Text>
      </View>
      <Text style={[t.bodyMedium, { color: ok === false ? AMBER : ok ? MINT : c.textSecondary }]}>{value}</Text>
    </View>
  );
  return (
    <Modal visible={!!day} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} style={styles.scrim} onPress={onClose} />
      {day ? (
        <View style={[styles.sheet, { backgroundColor: c.sheet, paddingBottom: insets.bottom + space.lg }]}>
          <View style={styles.handle} />
          <Text accessibilityRole="header" style={[t.title, { color: c.textPrimary }]}>
            {day.today ? tr('Today') : day.date.toLocaleDateString(dateLocale(), { weekday: 'long' })}
          </Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {v?.state === 'kept'
              ? tr('Every part held.')
              : v?.state === 'bent'
                ? tr('One part bent. That’s a normal day; the next one counts just as much.')
                : tr('This day is still running.')}
          </Text>
          <View style={{ gap: space.sm }}>
            {row(
              v?.limitKept ?? null,
              tr('Under {limit} a day', { limit: formatDuration(pact.dailyLimitMin) }),
              tr('Your pact’s apps together'),
              day.day.minutes === null ? '—' : formatDuration(day.day.minutes),
            )}
            {pact.closedFrom !== null
              ? row(
                  // Today's evening may still be ahead: nothing to say about it until it is over.
                  day.today && day.day.openedLate === 0 ? null : (v?.closedKept ?? null),
                  tr('Closed after {time}', { time: hourPhrase(pact.closedFrom) }),
                  day.day.openedLate > 0
                    ? trCount(day.day.openedLate, 'Opened anyway {n} time', 'Opened anyway {n} times')
                    : day.today
                      ? tr('This evening')
                      : tr('Not opened in the evening'),
                  day.day.openedLate > 0 ? tr('bent') : day.today ? tr('tonight') : tr('kept'),
                )
              : null}
          </View>
          {v?.closedKept === false ? (
            <GlassButton
              label={tr('Let Strict mode hold the evening part')}
              onPress={() => {
                onClose();
                router.push({ pathname: '/settings/block-editor', params: { id: 'pact' } });
              }}
            />
          ) : null}
          <TextButton label={tr('Close')} onPress={onClose} />
        </View>
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(3,5,10,0.6)' },
  sheet: {
    gap: space.md,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: 'rgba(233,213,255,0.3)',
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.25)' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: MIN_TOUCH, paddingHorizontal: space.base, borderRadius: MIN_TOUCH / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  appRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  card: { gap: space.md, borderRadius: 24 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dotCol: { alignItems: 'center', gap: 4, minWidth: 36, minHeight: MIN_TOUCH },
  dot: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  invite: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, padding: space.md, borderRadius: 20, borderWidth: 1 },
  quiet: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed' },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH },
  mark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
