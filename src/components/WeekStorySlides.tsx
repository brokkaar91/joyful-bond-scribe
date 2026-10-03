import React, { createContext, useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { formatClock, weekdayName } from '@/lib/format';
import { durationLabel as formatDuration } from '@/lib/slider';
import { LAB_ARM_META } from '@/lib/lab';
import { dayInitials } from '@/lib/week';
import { DOWNLOAD_LINK } from '@/config/contact';
import { SPENT_ON, keyStart, type SpentOn, type StoryScreenId, type WeekStory } from '@/lib/weekStory';
import { formatYears } from '@/lib/years';
import { useAppIcons } from '@/store/icons';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

import { appName } from '@/lib/appName';
import Icon, { type IconName } from './Icon';
import Logo, { LIMIT_PURPLE } from './Logo';
import { ProgressRing } from './Primitives';

/**
 * The ten screens of the weekly story (WS1–WS10). Each renders in two modes:
 * `story` inside the player, and `share` for the image people post — the same
 * screen without buttons and app names, with our name at the bottom.
 */

export type SlideMode = 'story' | 'share';

/** True inside a shared image: everything a little smaller, so the fixed 9:16 card holds it with our name around it. */
const Compact = createContext(false);
const useCompact = () => useContext(Compact);

const MINT = '#34D399';
const MINT_TEXT = '#6EE7B7';
const SKY = '#38BDF8';
const VIOLET = '#A78BFA';
const VIOLET_TEXT = '#E9D5FF';
const AMBER = '#F3B37A';
const SOFT = 'rgba(243,246,255,0.72)';
const MUTED = 'rgba(243,246,255,0.55)';
const WHITE = '#F3F6FF';

/** The background of each screen: two colours, top to bottom. */
export const SLIDE_COLORS: Record<StoryScreenId | 'summary', [string, string, string]> = {
  number: ['#0E3A2C', '#0B1D2E', '#120B2A'],
  days: ['#10324A', '#0B1A2E', '#120B2A'],
  hour: ['#0B0F2A', '#1B1240', '#08101E'],
  reach: ['#10324A', '#0B1A2E', '#120B2A'],
  autopilot: ['#2A1B5E', '#10203A', '#0B1D2E'],
  wins: ['#0E3A2C', '#12203A', '#2A1B5E'],
  pause: ['#0E3A2C', '#0B1D2E', '#120B2A'],
  best: ['#2A1B5E', '#10203A', '#0B1D2E'],
  years: ['#3A1B3E', '#1B1240', '#0B1D2E'],
  spent: ['#0E3A2C', '#0B1D2E', '#120B2A'],
  summary: ['#1B1240', '#0B1D2E', '#08261E'],
};

export function SlideBackground({ id }: { id: keyof typeof SLIDE_COLORS }) {
  const [a, b, c] = SLIDE_COLORS[id];
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`bg-${id}`} x1="0" y1="0" x2="0.3" y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="0.6" stopColor={b} />
          <Stop offset="1" stopColor={c} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#bg-${id})`} />
    </Svg>
  );
}

// ------------------------------------------------------------------ building blocks

function Kicker({ text, color }: { text: string; color: string }) {
  const { t } = useTheme();
  return <Text style={[t.label, { color, letterSpacing: 1 }]}>{text}</Text>;
}

function Title({ lead, accent, color }: { lead: string; accent?: string; color?: string }) {
  const { t } = useTheme();
  return (
    <Text accessibilityRole="header" style={[t.display, styles.title, useCompact() && { fontSize: 27, lineHeight: 32 }]}>
      {lead}
      {accent ? (
        <>
          {'\n'}
          <Text style={{ color: color ?? MINT_TEXT }}>{accent}</Text>
        </>
      ) : null}
    </Text>
  );
}

function Sub({ text }: { text: string }) {
  const { t } = useTheme();
  const compact = useCompact();
  return <Text style={[t.body, styles.sub, compact && { fontSize: 13, lineHeight: 18 }]}>{text}</Text>;
}

function Card({ children, accent }: { children: React.ReactNode; accent?: string }) {
  const compact = useCompact();
  return <View style={[styles.card, compact && { padding: 12, gap: 8 }, accent ? { borderColor: accent } : null]}>{children}</View>;
}

function Stat({ big, small, color = WHITE }: { big: string; small: string; color?: string }) {
  const { t } = useTheme();
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={[t.display, { fontSize: 24, lineHeight: 28, color }]}>{big}</Text>
      <Text style={[t.caption, { color: SOFT }]}>{small}</Text>
    </View>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  const { t } = useTheme();
  return (
    <View style={styles.legend}>
      {items.map(([label, color]) => (
        <View key={label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: color }]} />
          <Text style={[t.caption, { fontSize: 11, color: SOFT }]}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Two columns: before and now (or with and without), to scale. */
function TwoBars({ left, right }: { left: { value: number; label: string; caption: string }; right: { value: number; label: string; caption: string } }) {
  const { t } = useTheme();
  const compact = useCompact();
  const max = Math.max(left.value, right.value, 1);
  const col = (x: typeof left, good: boolean) => (
    <View style={styles.twoCol}>
      <Text style={[t.display, { fontSize: 22, color: good ? MINT_TEXT : SOFT }]}>{x.label}</Text>
      <View style={[styles.twoBar, { height: Math.max(8, (x.value / max) * (compact ? 100 : 150)), backgroundColor: good ? MINT : 'rgba(255,255,255,0.14)' }]} />
      <Text style={[t.caption, { color: MUTED }]}>{x.caption}</Text>
    </View>
  );
  return (
    <View style={[styles.two, compact && { minHeight: 140 }]}>
      {col(left, false)}
      {col(right, true)}
    </View>
  );
}

/** This week's days against last week's (grey), the best day mint, the hardest amber. */
function DayBars({ story, height }: { story: WeekStory; height?: number }) {
  const { t } = useTheme();
  const compact = useCompact();
  const max = Math.max(1, ...story.days.map((d) => Math.max(d.total, d.previous)));
  const initials = dayInitials(story.days.map((d) => d.key));
  return (
    <View style={[styles.dayBars, compact && { height: 100 }, height !== undefined && { height }]}>
      {story.days.map((d, i) => (
        <View key={d.key} style={styles.dayCol}>
          <View style={styles.dayTrack}>
            <View style={[styles.dayGhost, { height: `${(d.previous / max) * 100}%` }]} />
            <View
              style={[
                styles.dayFill,
                {
                  height: `${(d.total / max) * 100}%`,
                  backgroundColor: i === story.best ? MINT : i === story.hardest ? AMBER : SKY,
                },
              ]}
            />
          </View>
          <Text style={[t.caption, { fontSize: 10, color: MUTED }]}>{initials[i]}</Text>
        </View>
      ))}
    </View>
  );
}

/** Seven rows, 06:00–24:00, the colour growing with the minutes. */
function Heat({ story }: { story: WeekStory }) {
  const { t } = useTheme();
  const compact = useCompact();
  const hours = Array.from({ length: 18 }, (_, i) => i + 6);
  const max = Math.max(1, ...story.heat.flat());
  const initials = dayInitials(story.days.map((d) => d.key));
  const color = (m: number) => {
    const r = m / max;
    if (r < 0.05) return 'rgba(255,255,255,0.05)';
    if (r < 0.3) return 'rgba(56,189,248,0.28)';
    if (r < 0.55) return 'rgba(56,189,248,0.55)';
    if (r < 0.8) return 'rgba(167,139,250,0.8)';
    return AMBER;
  };
  return (
    <Card>
      {story.heat.map((row, d) => (
        <View key={d} style={styles.heatRow}>
          <Text style={[t.caption, styles.heatDay]}>{initials[d]}</Text>
          {hours.map((h) => (
            <View key={h} style={[styles.heatCell, compact && { height: 14 }, { backgroundColor: color(row[h] ?? 0) }]} />
          ))}
        </View>
      ))}
      <View style={[styles.heatRow, { marginLeft: 20 }]}>
        {hours.map((h) => (
          <Text key={h} style={[t.caption, styles.heatAxis]}>
            {h % 6 === 0 ? String(h).padStart(2, '0') : ''}
          </Text>
        ))}
      </View>
    </Card>
  );
}

/** The weekly averages as a line, the last point emphasised. */
function WeeksLine({ story }: { story: WeekStory }) {
  const w = 300;
  const h = 120;
  const values = [...(story.before > 0 ? [story.before] : []), ...story.weeks.map((x) => x.avg)];
  const max = Math.max(1, ...values) * 1.1;
  const pts = values.map((v, i) => [values.length === 1 ? w : (i / (values.length - 1)) * w, h - (v / max) * h] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w},${h} L0,${h} Z`;
  return (
    <Svg width="100%" height={h + 8} viewBox={`-4 -4 ${w + 8} ${h + 8}`}>
      <Defs>
        <LinearGradient id="weeksArea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={MINT} stopOpacity="0.45" />
          <Stop offset="1" stopColor={MINT} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Path d={area} fill="url(#weeksArea)" />
      <Path d={line} fill="none" stroke={MINT} strokeWidth={3} strokeLinejoin="round" />
    </Svg>
  );
}

function Win({ icon, big, small, color }: { icon: IconName; big: string; small: string; color: string }) {
  const { t } = useTheme();
  return (
    <Card>
      <View style={styles.winRow}>
        <View style={styles.winIcon}>
          <Icon name={icon} size={22} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[t.display, { fontSize: 26, lineHeight: 30, color }]}>{big}</Text>
          <Text style={[t.caption, { color: SOFT }]}>{small}</Text>
        </View>
      </View>
    </Card>
  );
}

function dayKeyOf(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function clock(ms: number): string {
  return formatClock(new Date(ms));
}

function hourRange(hour: number): string {
  const p = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;
  return `${p(hour)}–${p(hour + 1)}`;
}

function dayName(key: string): string {
  const name = weekdayName(new Date(keyStart(key)).getDay());
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function spentLabel(s: SpentOn): string {
  return {
    sport: tr('Sport'),
    sleep: tr('Sleep'),
    friends: tr('Friends'),
    study: tr('Study'),
    reading: tr('Reading'),
    outside: tr('Outside'),
    other: tr('Something else'),
  }[s];
}

/** "sport and sleep", "sport, sleep and friends". */
export function spentList(list: SpentOn[]): string {
  const words = list.map((s) => spentLabel(s).toLowerCase());
  if (words.length <= 1) return words[0] ?? '';
  return tr('{list} and {last}', { list: words.slice(0, -1).join(', '), last: words[words.length - 1]! });
}

// ------------------------------------------------------------------ the screens

export function SlideBody(props: { id: StoryScreenId; story: WeekStory; mode: SlideMode; onToggleSpent?: (s: SpentOn) => void }) {
  return (
    <Compact.Provider value={props.mode === 'share'}>
      <SlideContent {...props} />
    </Compact.Provider>
  );
}

function SlideContent({
  id,
  story,
  mode,
  onToggleSpent,
}: {
  id: StoryScreenId;
  story: WeekStory;
  mode: SlideMode;
  onToggleSpent?: (s: SpentOn) => void;
}) {
  const { t } = useTheme();
  const labels = useAppIcons((s) => s.labels);
  const share = mode === 'share';

  switch (id) {
    case 'number':
      return story.wonBack > 0 ? (
        <>
          <Kicker text={tr('THIS WEEK YOU WON BACK')} color={MINT_TEXT} />
          <Text style={[t.display, styles.hero, share && styles.heroCompact, { color: MINT_TEXT }]}>{formatDuration(story.wonBack)}</Text>
          <Sub text={tr('Compared with your days before ScreenLimit, in the apps you chose.')} />
          <TwoBars
            left={{ value: story.before, label: formatDuration(story.before), caption: tr('a day, before') }}
            right={{ value: story.avg, label: formatDuration(story.avg), caption: tr('a day, now') }}
          />
        </>
      ) : (
        <>
          <Kicker text={tr('THIS WEEK')} color={MINT_TEXT} />
          <Text style={[t.display, styles.hero, share && styles.heroCompact]}>{formatDuration(story.avg)}</Text>
          <Sub
            text={
              story.previousAvg > story.avg
                ? tr('a day in the apps you chose. That’s {n} less than last week.', { n: formatDuration(story.previousAvg - story.avg) })
                : tr('a day in the apps you chose. Last week: {n}.', { n: formatDuration(story.previousAvg) })
            }
          />
          <TwoBars
            left={{ value: story.previousAvg, label: formatDuration(story.previousAvg), caption: tr('a day, last week') }}
            right={{ value: story.avg, label: formatDuration(story.avg), caption: tr('a day, this week') }}
          />
        </>
      );

    case 'days': {
      const best = story.days[story.best]!;
      const hard = story.days[story.hardest]!;
      const diff = story.days.reduce((a, d) => a + d.previous - d.total, 0);
      return (
        <>
          <Kicker text={tr('DAY BY DAY')} color="#7DD3FC" />
          <Title lead={tr('{day} was your', { day: dayName(best.key) })} accent={tr('calmest day.')} />
          <Sub text={tr('Only {best}. {day} was harder: {hard}.', { best: formatDuration(best.total), day: dayName(hard.key), hard: formatDuration(hard.total) })} />
          <Card>
            <DayBars story={story} />
            <Legend items={[[tr('this week'), SKY], [tr('last week'), 'rgba(255,255,255,0.2)'], [tr('best'), MINT], [tr('hardest'), AMBER]]} />
          </Card>
          <View style={styles.row}>
            {story.onTrack !== null ? <Stat big={tr('{n} of 7', { n: story.onTrack })} small={tr('days under your limit')} color={MINT_TEXT} /> : null}
            {diff !== 0 ? (
              <Stat big={`${diff > 0 ? '−' : '+'}${formatDuration(Math.abs(diff))}`} small={tr('vs. last week')} />
            ) : null}
          </View>
        </>
      );
    }

    case 'hour': {
      const p = story.peak!;
      const lead = p.scope === 'weekdays' ? tr('Weekdays,') : p.scope === 'weekend' ? tr('Weekends,') : tr('Every day,');
      return (
        <>
          <Kicker text={tr('YOUR HARDEST HOUR')} color={AMBER} />
          <Title lead={lead} accent={`${hourRange(p.hour)}.`} color={AMBER} />
          <Sub text={tr('That hour is when you reach for your phone most.')} />
          <Heat story={story} />
          <Legend items={[[tr('quiet'), 'rgba(56,189,248,0.28)'], [tr('busy'), 'rgba(56,189,248,0.55)'], [tr('peak'), AMBER]]} />
        </>
      );
    }

    case 'reach': {
      const r = story.reach;
      const max = Math.max(1, ...r.perDay);
      const initials = dayInitials(story.days.map((d) => d.key));
      const long = r.longest;
      const minutes = long ? Math.round((long.end - long.start) / 60_000) : 0;
      return (
        <>
          <Kicker text={tr('HOW OFTEN YOU REACHED')} color="#7DD3FC" />
          <Title lead={trCount(r.average, '{n} time', '{n} times')} accent={tr('a day.')} color="#7DD3FC" />
          {r.gapMin !== null ? <Sub text={tr('Usually you were back after {n} minutes.', { n: r.gapMin })} /> : null}
          <Card>
            <View style={[styles.dayBars, share && { height: 100 }]}>
              {r.perDay.map((n, i) => (
                <View key={i} style={styles.dayCol}>
                  <View style={styles.dayTrack}>
                    <View style={[styles.dayFill, { height: `${(n / max) * 100}%`, backgroundColor: n === max && r.perDay.filter((x) => x === max).length === 1 ? AMBER : SKY }]} />
                  </View>
                  <Text style={[t.caption, { fontSize: 10, color: MUTED }]}>{initials[i]}</Text>
                </View>
              ))}
            </View>
          </Card>
          {long && minutes >= 5 ? (
            <Card accent="rgba(243,179,122,0.45)">
              <Kicker text={tr('YOUR LONGEST SESSION')} color={AMBER} />
              <Text style={[t.display, { fontSize: 26, lineHeight: 30, color: WHITE }]}>{tr('{n} minutes', { n: minutes })}</Text>
              <Text style={[t.caption, { color: SOFT }]}>
                {share
                  ? tr('{day}, {from} – {to}', { day: dayName(dayKeyOf(long.start)), from: clock(long.start), to: clock(long.end) })
                  : tr('{day}, {from} – {to}, {app}', {
                      day: dayName(dayKeyOf(long.start)),
                      from: clock(long.start),
                      to: clock(long.end),
                      app: appName(long.pkg, labels[long.pkg]),
                    })}
              </Text>
            </Card>
          ) : null}
        </>
      );
    }

    case 'autopilot': {
      const a = story.autopilot;
      return (
        <>
          <Kicker text={tr('ON AUTOPILOT')} color={VIOLET_TEXT} />
          <Title lead={tr('{n} in 10 opens', { n: Math.max(1, Math.round(a.share * 10)) })} accent={tr('lasted under a minute.')} color={VIOLET_TEXT} />
          <Sub text={trCount(a.quick, 'You opened an app and closed it within a minute {n} time. Often that’s habit, not a need.', 'You opened an app and closed it within a minute {n} times. Often that’s habit, not a need.')} />
          <View style={styles.center}>
            <ProgressRing size={180} stroke={22} progress={a.share} color={VIOLET} id="autopilot">
              <Text style={[t.display, { fontSize: 38, lineHeight: 42, color: WHITE }]}>{Math.round(a.share * 100)}%</Text>
              <Text style={[t.caption, { color: MUTED }]}>{tr('under a minute')}</Text>
            </ProgressRing>
          </View>
        </>
      );
    }

    case 'wins': {
      const w = story.wins;
      return (
        <>
          <Kicker text={tr('WHAT WORKED')} color={MINT_TEXT} />
          {w.pauses > 0 ? (
            <View style={styles.row}>
              <ProgressRing size={110} stroke={12} progress={w.letGo / w.pauses} color={VIOLET} id="letgo">
                <Text style={[t.display, { fontSize: 26, color: WHITE }]}>{w.letGo}×</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[t.display, { fontSize: 26, lineHeight: 30, color: WHITE }]}>{trCount(w.letGo, 'You let the urge go once.', 'You let the urge go {n} times.')}</Text>
                <Text style={[t.caption, { color: SOFT }]}>{tr('{pct}% of your pauses.', { pct: Math.round((w.letGo / w.pauses) * 100) })}</Text>
              </View>
            </View>
          ) : null}
          {w.feedSkips > 0 ? <Win icon="filter" big={String(w.feedSkips)} small={tr('Reels and Shorts skipped by the feed filter')} color="#7DD3FC" /> : null}
          {w.thoughtFirst > 0 ? (
            <Win
              icon="bulb"
              big={`${w.thoughtFirst}×`}
              small={tr('you thought first before opening AI · {n} times you solved it alone', { n: w.solvedAlone })}
              color={VIOLET_TEXT}
            />
          ) : null}
          {w.scrollsStopped > 0 ? <Win icon="wave" big={String(w.scrollsStopped)} small={tr('long scrolls stopped halfway')} color={AMBER} /> : null}
        </>
      );
    }

    case 'pause': {
      const [first, second] = story.pause;
      const name = (id: keyof typeof LAB_ARM_META) => LAB_ARM_META[id].label;
      const times = second && second.rate > 0 ? first!.rate / second.rate : 0;
      const tries = story.pause.reduce((a, p) => a + p.n, 0);
      return (
        <>
          <Kicker text={tr('WHAT WORKS FOR YOU')} color={MINT_TEXT} />
          <Title
            lead={name(first!.id)}
            accent={times >= 1.5 ? tr('works {n}× as well for you.', { n: (Math.round(times * 10) / 10).toString() }) : tr('works best for you.')}
          />
          <Sub text={tr('How often you let go after each kind of pause. ScreenLimit shows the best one more often.')} />
          <Card>
            {story.pause.slice(0, 4).map((p, i) => (
              <View key={p.id} style={{ gap: 6 }}>
                <View style={styles.spread}>
                  <Text style={[t.bodyMedium, { flex: 1, color: WHITE }]}>{name(p.id)}</Text>
                  <Text style={[t.display, { fontSize: 18, color: WHITE }]}>{Math.round(p.rate * 100)}%</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.trackFill, { width: `${p.rate * 100}%`, backgroundColor: i === 0 ? MINT : i === 1 ? SKY : VIOLET }]} />
                </View>
              </View>
            ))}
          </Card>
          <Text style={[t.caption, { color: MUTED }]}>{trCount(tries, 'Based on {n} pause so far.', 'Based on {n} pauses so far.')}</Text>
        </>
      );
    }

    case 'best': {
      const goal = story.goalStreak;
      return (
        <>
          <Kicker text={tr('SINCE YOU STARTED')} color={MINT_TEXT} />
          {story.bestWeek ? <Title lead={tr('Your best week')} accent={tr('ever.')} /> : <Title lead={tr('Your week,')} accent={tr('next to the others.')} />}
          <Sub
            text={[
              story.improvingStreak > 1 ? tr('{n} weeks in a row a little better.', { n: story.improvingStreak }) : null,
              goal > 0 ? trCount(goal, 'Your “time back” goal: met this week.', 'Your “time back” goal: met {n} weeks in a row.') : null,
            ]
              .filter(Boolean)
              .join(' ')}
          />
          <Card>
            <WeeksLine story={story} />
            <Text style={[t.caption, { color: MUTED }]}>{story.before > 0 ? tr('Your daily average: before ScreenLimit, then week by week.') : tr('Your daily average, week by week.')}</Text>
          </Card>
        </>
      );
    }

    case 'years': {
      const y = story.years!;
      return (
        <>
          <Kicker text={tr('THE BIG PICTURE')} color={MINT_TEXT} />
          <Title lead={tr('At this pace you get')} accent={tr('{n} years back.', { n: formatYears(y.back) })} />
          <Sub text={tr('Of your waking life, up to age 80. Before ScreenLimit your pace added up to {before} years on these apps; now it’s {now}.', { before: formatYears(y.before), now: formatYears(y.now) })} />
          <Card>
            <View style={styles.spread}>
              <Text style={[t.caption, { color: SOFT }]}>{tr('Before')}</Text>
              <Text style={[t.bodyMedium, { color: WHITE }]}>{tr('{n} years', { n: formatYears(y.before) })}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.trackFill, { width: '100%', backgroundColor: 'rgba(255,255,255,0.18)' }]} />
            </View>
            <View style={styles.spread}>
              <Text style={[t.caption, { color: SOFT }]}>{tr('Now')}</Text>
              <Text style={[t.bodyMedium, { color: MINT_TEXT }]}>{tr('{n} years', { n: formatYears(y.now) })}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.trackFill, { width: `${(y.now / Math.max(y.before, 0.01)) * 100}%`, backgroundColor: MINT }]} />
            </View>
          </Card>
          <Text style={[t.caption, { color: MUTED }]}>{tr('Hours a day × years until 80 ÷ 16 waking hours. An estimate: not all screen time is wasted.')}</Text>
        </>
      );
    }

    case 'spent': {
      const chosen = story.spentOn;
      const list = spentList(chosen);
      const line =
        chosen.length === 0
          ? share
            ? story.wonBack > 0
              ? tr('{time} back this week.', { time: formatDuration(story.wonBack) })
              : tr('{n} a day.', { n: formatDuration(story.avg) })
            : null
          : story.wonBack > 0
            ? tr('{time} back. I spent it on {list}.', { time: formatDuration(story.wonBack), list })
            : tr('This week I spent my time on {list}.', { list });
      return (
        <>
          <Kicker text={story.wonBack > 0 ? tr('YOUR {time}', { time: formatDuration(story.wonBack).toUpperCase() }) : tr('YOUR WEEK')} color={MINT_TEXT} />
          <Title lead={tr('What did you do')} accent={tr('with your time?')} />
          {!share ? <Sub text={tr('Tap what fits. It only goes on your share card.')} /> : null}
          {!share ? (
            <View style={styles.chips}>
              {SPENT_ON.map((s) => {
                const on = chosen.includes(s);
                return (
                  <Pressable
                    key={s}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    onPress={() => onToggleSpent?.(s)}
                    style={[styles.chip, on ? styles.chipOn : null]}
                  >
                    <Text style={[t.button, { fontSize: 15, color: WHITE }]}>{spentLabel(s)}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {line ? (
            <Card accent="rgba(110,231,183,0.45)">
              <Text style={[t.display, { fontSize: 22, lineHeight: 28, color: WHITE }]}>{line}</Text>
            </Card>
          ) : null}
        </>
      );
    }
  }
}

/** The one-image summary of the whole week, for "Share this whole report". */
export function SummaryBody({ story }: { story: WeekStory }) {
  return (
    <Compact.Provider value>
      <SummaryContent story={story} />
    </Compact.Provider>
  );
}

function SummaryContent({ story }: { story: WeekStory }) {
  const { t } = useTheme();
  const tiles: { big: string; small: string; color?: string }[] = [];
  if (story.onTrack !== null) tiles.push({ big: tr('{n}/7', { n: story.onTrack }), small: tr('days on track'), color: MINT_TEXT });
  if (story.wins.letGo > 0) tiles.push({ big: `${story.wins.letGo}×`, small: tr('let the urge go') });
  if (story.peak) tiles.push({ big: `${String(story.peak.hour).padStart(2, '0')}:00`, small: tr('my hardest hour'), color: AMBER });
  if (story.screens.includes('autopilot')) tiles.push({ big: `${Math.round(story.autopilot.share * 100)}%`, small: tr('opens under a minute') });
  if (story.years && story.screens.includes('years')) tiles.push({ big: tr('{n} yrs', { n: formatYears(story.years.back) }), small: tr('back by age 80'), color: MINT_TEXT });
  if (story.goalStreak > 0) tiles.push({ big: trCount(story.goalStreak, '{n} week', '{n} weeks'), small: tr('goal met in a row') });
  if (story.reach.average > 0 && tiles.length < 6) tiles.push({ big: `${story.reach.average}×`, small: tr('reached for it a day') });
  const list = spentList(story.spentOn);
  return (
    <>
      <Kicker text={tr('MY WEEK ON SCREENLIMIT')} color={VIOLET_TEXT} />
      {story.wonBack > 0 ? (
        <Title lead={tr('I won back')} accent={`${formatDuration(story.wonBack)}.`} />
      ) : (
        <Title lead={tr('My week:')} accent={tr('{n} a day.', { n: formatDuration(story.avg) })} />
      )}
      <Card>
        <DayBars story={story} height={72} />
      </Card>
      <View style={styles.tiles}>
        {/* Six compact tiles: with the logo above and the download button below, more do not fit a story image. */}
        {tiles.slice(0, 6).map((x) => (
          <View key={x.small} style={[styles.tile, styles.tileCompact]}>
            <Text style={[t.display, { fontSize: 22, lineHeight: 26, color: x.color ?? WHITE }]}>{x.big}</Text>
            <Text numberOfLines={1} style={[t.caption, { fontSize: 11, lineHeight: 15, color: SOFT }]}>{x.small}</Text>
          </View>
        ))}
      </View>
      {list ? (
        <Text style={[t.body, { color: WHITE }]}>
          {tr('Spent on')} <Text style={{ color: MINT_TEXT, fontWeight: '800' }}>{list}.</Text>
        </Text>
      ) : null}
    </>
  );
}

/** The top of every shared image: our logo and name, big, and the week it is about. */
export function ShareHeader({ range }: { range: string }) {
  const { t } = useTheme();
  return (
    <View style={styles.shareHead}>
      <Logo height={30} />
      <View style={{ flex: 1 }}>
        <Text style={[t.display, { fontSize: 22, lineHeight: 26, color: WHITE }]}>
          Screen<Text style={{ color: LIMIT_PURPLE }}>Limit</Text>
        </Text>
        <Text style={[t.caption, { color: SOFT }]}>{range}</Text>
      </View>
    </View>
  );
}

/**
 * The bottom of every shared image: the line we stand for, and a download
 * button with the address under it (Google Play once linked, DOWNLOAD_LINK).
 */
export function ShareFooter() {
  const { t } = useTheme();
  return (
    <View style={styles.footer}>
      <View style={{ flex: 1 }}>
        <Text style={[t.bodyMedium, { fontSize: 13, lineHeight: 17, color: WHITE }]}>{tr('Use your phone.')}</Text>
        <Text style={[t.bodyMedium, { fontSize: 13, lineHeight: 17, color: LIMIT_PURPLE }]}>{tr('Don’t let it use you.')}</Text>
      </View>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <View style={styles.download}>
          <Icon name="download" size={16} color="#06231A" strokeWidth={2.4} />
          <Text style={[t.button, { fontSize: 13, color: '#06231A' }]}>{tr('Download the app')}</Text>
        </View>
        <Text style={[t.caption, { fontSize: 11, color: SOFT }]}>{DOWNLOAD_LINK.replace(/^https?:\/\//, '')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 34, lineHeight: 40, color: WHITE },
  hero: { fontSize: 76, lineHeight: 82, color: WHITE },
  heroCompact: { fontSize: 60, lineHeight: 66 },
  sub: { fontSize: 16, lineHeight: 22, color: SOFT },
  card: { gap: 10, padding: space.base, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.06)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  center: { alignItems: 'center', paddingVertical: space.sm },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 3 },
  two: { flexDirection: 'row', gap: space.md, alignItems: 'flex-end', minHeight: 200 },
  twoCol: { flex: 1, gap: 6, justifyContent: 'flex-end' },
  twoBar: { borderRadius: 14 },
  dayBars: { flexDirection: 'row', gap: 6, height: 140 },
  dayCol: { flex: 1, alignItems: 'center', gap: 4 },
  dayTrack: { flex: 1, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  dayGhost: { position: 'absolute', bottom: 0, width: '84%', borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.10)' },
  dayFill: { width: '56%', borderRadius: 5 },
  heatRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  heatDay: { width: 17, fontSize: 10, color: MUTED },
  heatCell: { flex: 1, height: 20, borderRadius: 4 },
  heatAxis: { flex: 1, fontSize: 9, color: MUTED },
  winRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  winIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  track: { height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)', overflow: 'hidden' },
  trackFill: { height: 12, borderRadius: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { minHeight: 48, paddingHorizontal: space.base, borderRadius: 24, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.22)', justifyContent: 'center' },
  chipOn: { borderColor: MINT_TEXT, backgroundColor: 'rgba(52,211,153,0.18)' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '48%', flexGrow: 1, padding: space.md, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)', backgroundColor: 'rgba(255,255,255,0.06)' },
  tileCompact: { paddingVertical: space.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)' },
  shareHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingBottom: space.sm },
  download: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, backgroundColor: MINT },
});
