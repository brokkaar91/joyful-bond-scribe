import React, { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';

import { appName } from '@/lib/appName';
import { formatHour, numberSize } from '@/lib/format';
import { durationLabel as formatDuration } from '@/lib/slider';
import { dayInitials, formatWeekRange } from '@/lib/week';
import { keyStart, type WeekStory } from '@/lib/weekStory';
import { formatYears } from '@/lib/years';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

import { ShareFooter, ShareHeader } from './WeekStorySlides';

/**
 * The week report on one screen (Geoff, 2026-12-07: WR2A). Tiles with small
 * charts, each shown only when the phone measured enough for it. The share
 * image (WeekReportCard) carries totals only, never which apps.
 */

const APP_COLORS = ['#34D399', '#7DD3FC', '#C4B5FD', '#FDE68A'];
const OTHER_COLOR = 'rgba(255,255,255,0.35)';
const MAX_WEEKS = 6;

function signed(min: number): string {
  return `${min > 0 ? '+' : '−'}${formatDuration(Math.abs(min))}`;
}

/** The facts both the screen and the share image draw from, decided once. */
function facts(story: WeekStory) {
  const weeks = story.weeks.slice(-MAX_WEEKS);
  const judged = story.timerDays.filter((d): d is boolean => d !== null);
  const hourTotal = story.hours.reduce((a, b) => a + b, 0);
  const peak = hourTotal >= 30 ? story.hours.indexOf(Math.max(...story.hours)) : null;
  return {
    won: story.before > 0 && story.wonBack > 0,
    weeks: weeks.length >= 2 ? weeks : null,
    letGo: story.wins.pauses > 0 ? Math.round((story.wins.letGo / story.wins.pauses) * 100) : null,
    within: judged.length > 0 ? { ok: judged.filter(Boolean).length, of: judged.length } : null,
    peak,
    years: story.years && story.years.back >= 0.1 ? story.years.back : null,
    autopilot: story.autopilot.quick > 0 ? Math.round(story.autopilot.share * 100) : null,
  };
}

/** A line through the weekly averages, lowest last when things go well. */
function TrendLine({ values, height, color, dot }: { values: number[]; height: number; color: string; dot: string }) {
  const [width, setWidth] = useState(0);
  const pad = 6;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const x = (i: number) => pad + (i * (width - pad * 2)) / Math.max(1, values.length - 1);
  const y = (v: number) => pad + ((max - v) / span) * (height - pad * 2);
  const points = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <View style={{ height }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Polyline points={points} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
          <Circle cx={x(0)} cy={y(values[0]!)} r={3.5} fill={dot} />
          <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1]!)} r={4.5} fill={color} />
        </Svg>
      ) : null}
    </View>
  );
}

/** Seven bars, the best day in mint, with "before" as a dashed line when it is known. */
function DayBars({ story, height, bar, best, line }: { story: WeekStory; height: number; bar: string; best: string; line: string }) {
  const top = Math.max(story.before, ...story.days.map((d) => d.total), 1);
  return (
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 5 }}>
      {story.before > 0 ? (
        <View style={[styles.beforeLine, { bottom: (story.before / top) * height, borderColor: line }]} />
      ) : null}
      {story.days.map((d, i) => (
        <View
          key={d.key}
          style={{ flex: 1, height: Math.max(2, (d.total / top) * height), borderRadius: 4, backgroundColor: i === story.best ? best : bar }}
        />
      ))}
    </View>
  );
}

function Tile({ children, wide, tone = 'glass', label }: { children: React.ReactNode; wide?: boolean; tone?: 'glass' | 'accent' | 'violet'; label?: string }) {
  const { c } = useTheme();
  const surface =
    tone === 'accent'
      ? { backgroundColor: c.accentTint, borderColor: c.accentBorder }
      : tone === 'violet'
        ? { backgroundColor: c.violetTint, borderColor: c.violetBorder }
        : { backgroundColor: c.glass, borderColor: c.glassBorder };
  return (
    <View accessible={!!label} accessibilityLabel={label} style={[styles.tile, wide ? styles.wide : styles.half, surface]}>
      {children}
    </View>
  );
}

/**
 * The screen's tiles. `labels` are the apps' names as the user knows them.
 * `teaser` (free users): only the headline and your top app; the rest is Premium.
 */
export function WeekReportTiles({ story, labels, teaser = false }: { story: WeekStory; labels: Record<string, string>; teaser?: boolean }) {
  const { c, t } = useTheme();
  const f = facts(story);
  const apps = teaser ? story.apps.filter((a) => !a.other).slice(0, 1) : story.apps;
  const totalApps = story.apps.reduce((a, x) => a + x.minutes, 0);
  const compareApps = story.comparable;
  const initials = dayInitials(story.days.map((d) => d.key));
  const nameOf = (a: WeekStory['apps'][number]) => (a.other ? tr('Other apps') : appName(a.pkg, labels[a.pkg], a.label));

  // Half-width tiles; an odd one out at the end takes the whole row.
  const small: ((wide: boolean) => React.ReactNode)[] = [];
  if (story.opens.now > 0) {
    const delta = story.opens.previous !== null ? story.opens.now - story.opens.previous : null;
    small.push((wide) => (
      <Tile key="opens" wide={wide} label={tr('{n} opens a day', { n: story.opens.now })}>
        <Text style={[styles.tileLabel, { color: c.textSecondary }]}>{tr('Opens a day')}</Text>
        <View style={styles.spread}>
          <Text style={[t.numeric, styles.num, { color: c.textPrimary }]}>
            {story.opens.now}
            {delta !== null && delta !== 0 ? (
              <Text style={{ fontSize: 13, color: delta < 0 ? c.accent : c.amber }}>{`  ${delta < 0 ? '↓' : '↑'}${Math.abs(delta)}`}</Text>
            ) : null}
          </Text>
          {f.autopilot !== null ? (
            <Svg width={32} height={32} viewBox="0 0 36 36">
              <Circle cx={18} cy={18} r={14} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={5} />
              <Circle cx={18} cy={18} r={14} fill="none" stroke={c.link} strokeWidth={5} strokeDasharray={`${(f.autopilot / 100) * 88} 88`} transform="rotate(-90 18 18)" />
            </Svg>
          ) : null}
        </View>
        {f.autopilot !== null ? (
          <Text style={[styles.note, { color: c.textSecondary }]}>
            {tr('{pct}% put away within a minute', { pct: f.autopilot })}
          </Text>
        ) : null}
      </Tile>
    ));
  }
  const letGo = f.letGo;
  if (letGo !== null) {
    small.push((wide) => (
      <Tile key="pauses" wide={wide} label={tr('{pct}% of pauses: app not opened', { pct: letGo })}>
        <Text style={[styles.tileLabel, { color: c.textSecondary }]}>{tr('Pauses')}</Text>
        <Text style={[t.numeric, styles.num, { color: c.textPrimary }]}>
          {letGo}%
        </Text>
        <View style={[styles.track, { backgroundColor: 'rgba(255,255,255,0.12)' }]}>
          <View style={[styles.trackFill, { width: `${letGo}%`, backgroundColor: c.accent }]} />
        </View>
        <Text style={[styles.note, { color: c.textSecondary }]}>
          {story.wins.scrollsStopped > 0
            ? tr('{letGo} of {pauses} not opened · {n} long scrolls stopped', { letGo: story.wins.letGo, pauses: story.wins.pauses, n: story.wins.scrollsStopped })
            : tr('{letGo} of {pauses} not opened', { letGo: story.wins.letGo, pauses: story.wins.pauses })}
        </Text>
      </Tile>
    ));
  }
  const peak = f.peak;
  if (peak !== null) {
    const top = Math.max(...story.hours, 1);
    small.push((wide) => (
      <Tile key="day" wide={wide} label={tr('Hardest hour: {hour}', { hour: formatHour(peak) })}>
        <Text style={[styles.tileLabel, { color: c.textSecondary }]}>{tr('Your day')}</Text>
        <View style={styles.hours}>
          {story.hours.map((m, h) => (
            <View key={h} style={{ flex: 1, height: Math.max(2, (m / top) * 34), borderRadius: 1.5, backgroundColor: h === peak ? c.amber : 'rgba(255,255,255,0.28)' }} />
          ))}
        </View>
        <Text style={[styles.note, { color: c.textSecondary }]}>
          {tr('Hardest hour')} <Text style={{ color: c.amber, fontWeight: '700' }}>{formatHour(peak)}</Text>
        </Text>
      </Tile>
    ));
  }
  const within = f.within;
  if (within) {
    small.push((wide) => (
      <Tile key="timers" wide={wide} label={tr('{ok} of {of} days within your limits', { ok: within.ok, of: within.of })}>
        <Text style={[styles.tileLabel, { color: c.textSecondary }]}>{tr('Within your limits')}</Text>
        <Text style={[t.numeric, styles.num, { color: c.textPrimary }]}>{tr('{ok} of {of}', { ok: within.ok, of: within.of })}</Text>
        <View style={styles.dayDots}>
          {story.timerDays.map((d, i) => (
            <View
              key={story.days[i]?.key ?? i}
              style={[styles.dayDot, { backgroundColor: d === null ? 'rgba(255,255,255,0.08)' : d ? c.accent : 'rgba(243,179,122,0.7)' }]}
            >
              <Text style={[styles.dayDotText, { color: d === null ? c.textMuted : c.textOnAccent }]}>{initials[i]?.slice(0, 1)}</Text>
            </View>
          ))}
        </View>
      </Tile>
    ));
  }

  return (
    <View style={styles.grid}>
      <Tile
        wide
        tone="accent"
        label={f.won ? tr('Won back this week: {time}', { time: formatDuration(story.wonBack) }) : tr('{time} a day', { time: formatDuration(story.avg) })}
      >
        <View style={styles.spread}>
          <View style={{ gap: 1, flexShrink: 1 }}>
            <Text style={[styles.tileLabel, { color: c.accent }]}>{f.won ? tr('Won back') : tr('A day in your apps')}</Text>
            <Text numberOfLines={1} style={[t.numeric, styles.hero, { fontSize: numberSize(formatDuration(f.won ? story.wonBack : story.avg), 36), color: c.accent }]}>
              {formatDuration(f.won ? story.wonBack : story.avg)}
            </Text>
            {f.won && story.wonBackChange !== null && story.wonBackChange !== 0 ? (
              <Text style={[styles.note, { color: story.wonBackChange > 0 ? c.accent : c.amber }]}>
                {tr('{change} vs last week', { change: signed(story.wonBackChange) })}
              </Text>
            ) : !f.won && story.before > 0 ? (
              <Text style={[styles.note, { color: c.textSecondary }]}>{tr('Before ScreenLimit: {time}', { time: formatDuration(story.before) })}</Text>
            ) : null}
          </View>
          <View style={{ width: 132 }}>
            <DayBars story={story} height={60} bar="rgba(167,243,208,0.4)" best={c.accent} line="rgba(243,179,122,0.8)" />
          </View>
        </View>
      </Tile>

      {f.weeks && !teaser ? (
        <Tile wide label={tr('Time a day went from {from} to {to}', { from: formatDuration(f.weeks[0]!.avg), to: formatDuration(f.weeks.at(-1)!.avg) })}>
          <View style={styles.spread}>
            <Text style={[styles.tileLabel, { color: c.textSecondary }]}>{trCount(f.weeks.length, 'Time a day · last {n} week', 'Time a day · last {n} weeks')}</Text>
            {story.improvingStreak >= 2 ? (
              <Text style={[styles.badge, { color: c.violetText, backgroundColor: c.violetTint }]}>
                {tr('{n} weeks better in a row', { n: story.improvingStreak })}
              </Text>
            ) : story.bestWeek ? (
              <Text style={[styles.badge, { color: c.violetText, backgroundColor: c.violetTint }]}>{tr('Your best week yet')}</Text>
            ) : null}
          </View>
          <TrendLine values={f.weeks.map((w) => w.avg)} height={52} color={c.accent} dot={c.textSecondary} />
          <View style={styles.spread}>
            <Text style={[styles.note, { color: c.textSecondary }]}>{formatDuration(f.weeks[0]!.avg)}</Text>
            <Text style={[styles.note, { color: c.accent, fontWeight: '700' }]}>{formatDuration(f.weeks.at(-1)!.avg)}</Text>
          </View>
        </Tile>
      ) : null}

      {totalApps > 0 && apps.length > 0 ? (
        <Tile wide>
          <View style={styles.spread}>
            <Text style={[styles.tileLabel, { color: c.textSecondary }]}>
              {teaser ? tr('Your top app') : tr('Where it went · {time}', { time: formatDuration(totalApps) })}
            </Text>
            {compareApps ? <Text style={[styles.note, { color: c.textMuted }]}>{tr('vs last week')}</Text> : null}
          </View>
          {teaser ? null : (
            <View style={styles.stack} accessible={false} importantForAccessibility="no-hide-descendants">
              {story.apps.map((a, i) => (
                <View key={a.pkg || 'other'} style={{ flex: a.minutes, backgroundColor: a.other ? OTHER_COLOR : APP_COLORS[i] }} />
              ))}
            </View>
          )}
          <View style={styles.legend}>
            {apps.map((a, i) => {
              const delta = a.minutes - a.previous;
              return (
                <View
                  key={a.pkg || 'other'}
                  accessible
                  accessibilityLabel={compareApps ? `${nameOf(a)}, ${formatDuration(a.minutes)}, ${signed(delta)}` : `${nameOf(a)}, ${formatDuration(a.minutes)}`}
                  style={styles.legendItem}
                >
                  <View style={[styles.swatch, { backgroundColor: a.other ? OTHER_COLOR : APP_COLORS[i] }]} />
                  <Text numberOfLines={1} style={[styles.legendText, { flex: 1, color: c.textPrimary }]}>{nameOf(a)}</Text>
                  <Text style={[styles.legendText, { color: c.textSecondary }]}>{formatDuration(a.minutes)}</Text>
                  {compareApps ? (
                    <Text style={[styles.legendText, styles.legendDelta, { color: delta <= 0 ? c.accent : c.amber }]}>{delta === 0 ? '=' : signed(delta)}</Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </Tile>
      ) : null}

      {teaser ? null : small.map((tile, i) => tile(small.length % 2 === 1 && i === small.length - 1))}

      {f.years !== null && !teaser ? (
        <Tile wide tone="violet" label={tr('Kept up, that is {n} years back by age 80', { n: formatYears(f.years) })}>
          <View style={styles.spread}>
            <Text style={[t.body, { fontSize: 13, color: c.violetText }]}>{tr('Kept up, by age 80')}</Text>
            <Text style={[t.numeric, { fontSize: 20, color: c.violetText }]}>{tr('+{n} years', { n: formatYears(f.years) })}</Text>
          </View>
        </Tile>
      ) : null}
    </View>
  );
}

/** The shared image, 360 × 640: totals only, never which apps. */
export function WeekReportCard({ story }: { story: WeekStory }) {
  const { t } = useTheme();
  const f = facts(story);
  const range = formatWeekRange(new Date(keyStart(story.range.first)));
  const stats: { big: string; small: string; violet?: boolean }[] = [];
  if (story.opens.now > 0) {
    stats.push({
      big: String(story.opens.now),
      small: story.opens.previous !== null && story.opens.previous > story.opens.now
        ? tr('opens a day, {n} fewer', { n: story.opens.previous - story.opens.now })
        : tr('opens a day'),
    });
  }
  if (f.letGo !== null) stats.push({ big: `${f.letGo}%`, small: tr('of pauses, I did something else') });
  if (f.within) stats.push({ big: tr('{ok} of {of}', { ok: f.within.ok, of: f.within.of }), small: tr('days within my limits') });
  if (f.years !== null) stats.push({ big: tr('+{n} yrs', { n: formatYears(f.years) }), small: tr('back by age 80'), violet: true });

  return (
    <View style={styles.card}>
      <ShareHeader range={range} />
      <View style={[styles.cardTile, { backgroundColor: 'rgba(52,211,153,0.12)', borderColor: 'rgba(52,211,153,0.4)' }]}>
        <Text style={[styles.tileLabel, { color: '#A7F3D0' }]}>{f.won ? tr('I won back') : tr('A day in my apps')}</Text>
        <View style={styles.spread}>
          <Text numberOfLines={1} style={[t.numeric, { fontSize: numberSize(formatDuration(f.won ? story.wonBack : story.avg), 40), lineHeight: 44, color: '#34D399' }, styles.whole]}>
            {formatDuration(f.won ? story.wonBack : story.avg)}
          </Text>
          {f.won && story.wonBackChange !== null && story.wonBackChange > 0 ? (
            <Text style={[styles.note, styles.beside, { color: '#A7F3D0' }]}>{tr('{change} vs last week', { change: signed(story.wonBackChange) })}</Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.cardTile, { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.13)' }]}>
        {f.weeks ? (
          <>
            <View style={styles.spread}>
              <Text style={[styles.tileLabel, { color: 'rgba(243,246,255,0.72)' }]}>{trCount(f.weeks.length, 'Time a day · {n} week', 'Time a day · {n} weeks')}</Text>
              {story.improvingStreak >= 2 ? (
                <Text style={[styles.note, { color: '#E9D5FF', fontWeight: '700' }]}>{tr('{n} better in a row', { n: story.improvingStreak })}</Text>
              ) : null}
            </View>
            <TrendLine values={f.weeks.map((w) => w.avg)} height={52} color="#34D399" dot="rgba(243,246,255,0.6)" />
            <View style={styles.spread}>
              <Text style={[styles.note, { color: 'rgba(243,246,255,0.72)' }]}>{formatDuration(f.weeks[0]!.avg)}</Text>
              <Text style={[styles.note, { color: '#34D399', fontWeight: '700' }]}>{formatDuration(f.weeks.at(-1)!.avg)}</Text>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.tileLabel, { color: 'rgba(243,246,255,0.72)' }]}>{tr('My week, day by day')}</Text>
            <DayBars story={story} height={64} bar="rgba(255,255,255,0.22)" best="#34D399" line="rgba(243,179,122,0.8)" />
          </>
        )}
      </View>
      <View style={styles.grid}>
        {stats.map((s) => (
          <View
            key={s.small}
            style={[
              styles.cardTile,
              styles.half,
              s.violet
                ? { backgroundColor: 'rgba(168,85,247,0.14)', borderColor: 'rgba(168,85,247,0.4)' }
                : { backgroundColor: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.13)' },
            ]}
          >
            <Text style={[t.numeric, { fontSize: 22, lineHeight: 26, color: s.violet ? '#E9D5FF' : '#F3F6FF' }]}>{s.big}</Text>
            <Text style={[styles.note, { color: s.violet ? '#E9D5FF' : 'rgba(243,246,255,0.72)' }]}>{s.small}</Text>
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <ShareFooter />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { padding: 14, borderRadius: 20, borderWidth: 1, gap: 6 },
  wide: { width: '100%' },
  half: { flexBasis: '47%', flexGrow: 1 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  // The number people share is never cut short; the words next to it wrap instead.
  whole: { flexShrink: 0 },
  beside: { flexShrink: 1, textAlign: 'right' },
  tileLabel: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  note: { fontSize: 12, lineHeight: 16 },
  hero: { fontSize: 36, lineHeight: 40 },
  num: { fontSize: 24, lineHeight: 28 },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, overflow: 'hidden' },
  beforeLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1.5, borderStyle: 'dashed' },
  stack: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  // One app per line: two next to each other cut the names off on a narrow phone.
  legend: { gap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendText: { fontSize: 13, lineHeight: 18 },
  legendDelta: { minWidth: 58, textAlign: 'right', fontWeight: '700' },
  swatch: { width: 8, height: 8, borderRadius: 4 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  trackFill: { height: 6, borderRadius: 3 },
  hours: { flexDirection: 'row', alignItems: 'flex-end', gap: 1.5, height: 34 },
  dayDots: { flexDirection: 'row', gap: 4 },
  dayDot: { flex: 1, height: 18, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  dayDotText: { fontSize: 9, fontWeight: '700' },
  card: { width: 360, height: 640, padding: 22, gap: 10, backgroundColor: '#070A12' },
  cardTile: { padding: 12, borderRadius: 18, borderWidth: 1, gap: 4 },
});
