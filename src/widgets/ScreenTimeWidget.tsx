import React from 'react';
import { PixelRatio } from 'react-native';
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { sizeToFit } from '@/lib/format';
import { fits } from '@/lib/screenTimeWidget';

import { SHIELD_SVG } from './FocusWidget';

/**
 * The screen-time widget (Geoff, 2026-12-13: ST1 "Eén getal" and ST2 "Je week").
 * Which one shows is set in the app (Settings → Home-screen widgets); "number"
 * is the default, and "week" falls back to it when the widget is too narrow.
 * Everything comes in as props: the widget never reads the app's stores.
 */
export type ScreenTimeStyle = 'number' | 'week';

export type ScreenTimeView = {
  /** "Total screen time". */
  label: string;
  /** "Today". */
  scope: string;
  /** "▼ 34 min", for the week layout and where the sentence doesn't fit. */
  deltaShort: string;
  /** "1h 48m". */
  big: string;
  /** "▼ 34 min under your usual day", or '' when there is no usual day yet. */
  delta: string;
  /** Under the usual day (mint) or over it (amber). */
  under: boolean;
  /** 0–1: today against the usual day, for the bar. */
  fill: number;
  /** "Usual day: 2h 22m", or ''. */
  usualLabel: string;
  /** The last 7 days, oldest first, with today last. */
  days: { letter: string; minutes: number; today: boolean }[];
  /** The usual day in minutes, for the line over the bars; 0 when unknown. */
  usual: number;
  /** "Week: 2h 04m a day". */
  weekLabel: string;
};

const MINT = '#34D399';
const AMBER = '#F3B37A';
const WHITE = '#F3F6FF';
const SOFT = '#A7B0C8';
const MUTED = '#8E97AE';

const PADDING = 14;
/** The padding and the border, on both sides. */
const EDGES = 2 * (PADDING + 1);
/** The shield (20) and the gap next to it (8). */
const SHIELD = 28;
/** The week layout: its left column, the gap to the bars, and the gaps between them. */
const COLUMN = 132;
const GAP = 14;
const BAR_GAP = 6;

/** The system's font size counts, up to a fifth larger: beyond that nothing fits in two cells. */
const MAX_TEXT_SCALE = 1.2;

type TextProps = { text: string; size: number; color: `#${string}`; weight?: '400' | '700' | '800'; lines?: number };

/** Sizes are in dp, already scaled: Android must not scale them again. */
function T({ text, size, color, weight = '400', lines = 1 }: TextProps) {
  return <TextWidget text={text} allowFontScaling={false} maxLines={lines} truncate="END" style={{ fontSize: size, fontWeight: weight, color }} />;
}

/** `k` is the text scale, `room` the width inside, in dp. */
type LayoutProps = { v: ScreenTimeView; k: number; room: number };

const nameFits = ({ v, k, room }: LayoutProps) => fits(v.label, 12 * k, room - SHIELD);

/**
 * The shield with "Total screen time" and "Today" next to it. Without room for
 * the name (a narrow widget, German) it goes above the number, see Numbers.
 */
function Head(p: LayoutProps) {
  const named = nameFits(p);
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
      <SvgWidget svg={SHIELD_SVG} style={{ width: 20, height: 24 }} />
      <FlexWidget style={{ flexDirection: 'column' }}>
        {named ? <T text={p.v.label} size={12 * p.k} weight="700" color="#E2E7F5" /> : null}
        <T text={p.v.scope} size={(named ? 10 : 12) * p.k} color={SOFT} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Today's total, with how it compares to the usual day under it. */
function Numbers({ size, delta, ...p }: LayoutProps & { size: number; delta: string }) {
  return (
    <FlexWidget style={{ flexDirection: 'column' }}>
      {nameFits(p) ? null : <T text={p.v.label} size={12 * p.k} weight="700" color="#E2E7F5" lines={2} />}
      <T text={p.v.big} size={sizeToFit(p.v.big, size * p.k, p.room)} weight="800" color={WHITE} />
      {delta ? <T text={delta} size={12 * p.k} weight="700" color={p.v.under ? MINT : AMBER} lines={3} /> : null}
    </FlexWidget>
  );
}

function NumberLayout(p: LayoutProps) {
  const { v, k, room } = p;
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
      <Head {...p} />
      <Numbers {...p} size={32} delta={fits(v.delta, 12 * k, room, 2) ? v.delta : v.deltaShort} />
      {v.usualLabel ? (
        <FlexWidget style={{ flexDirection: 'column', flexGap: 4, width: 'match_parent' }}>
          <FlexWidget style={{ width: 'match_parent', height: 8, borderRadius: 4, backgroundColor: '#20263A', flexDirection: 'row' }}>
            <FlexWidget style={{ flex: Math.max(1, Math.round(v.fill * 100)), height: 8, borderRadius: 4, backgroundColor: v.under ? MINT : AMBER }} />
            {v.fill < 1 ? <FlexWidget style={{ flex: Math.max(1, Math.round((1 - v.fill) * 100)), height: 8 }} /> : null}
          </FlexWidget>
          <T text={v.usualLabel} size={10 * k} color={MUTED} lines={2} />
        </FlexWidget>
      ) : null}
    </FlexWidget>
  );
}

function WeekLayout({ v, k, room }: LayoutProps) {
  const left = { v, k, room: COLUMN };
  const top = Math.max(v.usual, ...v.days.map((d) => d.minutes), 1);
  const BAR = 70;
  // "Mo" needs about 17 dp under its bar; with less, one letter.
  const bar = (room - COLUMN - GAP - 6 * BAR_GAP) / 7;
  const short = bar < 17 * k;
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'row', flexGap: GAP }}>
      <FlexWidget style={{ width: COLUMN, height: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
        <Head {...left} />
        <Numbers {...left} size={28} delta={v.deltaShort} />
        <T text={v.weekLabel} size={fits(v.weekLabel, 11 * k, COLUMN) ? 11 * k : 10} color={MUTED} lines={2} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'flex-end', flexGap: 4 }}>
        <FlexWidget style={{ width: 'match_parent', height: BAR, flexDirection: 'row', alignItems: 'flex-end', flexGap: BAR_GAP }}>
          {v.days.map((d, i) => (
            <FlexWidget
              key={i}
              style={{
                flex: 1,
                height: Math.max(4, Math.round((d.minutes / top) * BAR)),
                borderRadius: 5,
                backgroundColor: v.usual > 0 && d.minutes > v.usual ? '#C9936A' : d.today ? MINT : '#1F6B55',
              }}
            />
          ))}
        </FlexWidget>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: BAR_GAP }}>
          {v.days.map((d, i) => (
            <FlexWidget key={i} style={{ flex: 1, alignItems: 'center' }}>
              <T text={short ? d.letter.slice(0, 1) : d.letter} size={10 * k} color={d.today ? WHITE : MUTED} />
            </FlexWidget>
          ))}
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}

export function ScreenTimeWidget({ view, style, widthDp }: { view: ScreenTimeView; style: ScreenTimeStyle; widthDp: number }) {
  // A launcher that doesn't know the size yet says 0: draw for two ordinary cells.
  const width = widthDp > 0 ? widthDp : 150;
  const layout = { v: view, k: Math.min(MAX_TEXT_SCALE, Math.max(1, PixelRatio.getFontScale())), room: width - EDGES };
  // "Your week" needs the width of four cells; narrower, it shows the number.
  const week = style === 'week' && width >= 250;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'screenlimit://today' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        padding: PADDING,
        borderRadius: 26,
        backgroundColor: '#0B0F1C',
        borderWidth: 1,
        borderColor: '#262C3D',
      }}
    >
      {week ? <WeekLayout {...layout} /> : <NumberLayout {...layout} />}
    </FlexWidget>
  );
}
