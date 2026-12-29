import React from 'react';
import { FlexWidget, SvgWidget } from 'react-native-android-widget';

import { appLink } from '@/config/trial';
import { sizeToFit } from '@/lib/format';
import { fits } from '@/lib/screenTimeWidget';

import { Bar, Card } from './Card';
import { LOOK, turtle } from './drawings';
import { T, textScale } from './text';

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

const PADDING = 13;
/** The padding and the border, on both sides. */
const EDGES = 2 * (PADDING + 2);
/** The turtle and the gap next to him. */
const HIM = turtle('peek', 32);
const SHIELD = HIM.style.width + 6;
/** The week layout: its left column, the gap to the bars, and the gaps between them. */
const COLUMN = 132;
const GAP = 14;
const BAR_GAP = 6;

/** `k` is the text scale, `room` the width inside, in dp. */
type LayoutProps = { v: ScreenTimeView; k: number; room: number };

const nameFits = ({ v, k, room }: LayoutProps) => fits(v.label, 12 * k, room - SHIELD);

/**
 * The turtle with "Total screen time" and "Today" next to him. Without room for
 * the name (a narrow widget, German) it goes above the number, see Numbers.
 */
function Head(p: LayoutProps) {
  const named = nameFits(p);
  return (
    <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 6 }}>
      <SvgWidget svg={HIM.svg} style={HIM.style} />
      <FlexWidget style={{ flexDirection: 'column' }}>
        {named ? <T text={p.v.label} size={12 * p.k} font="round" color={LOOK.link} /> : null}
        <T text={p.v.scope} size={sizeToFit(p.v.scope, (named ? 11 : 13) * p.k, p.room - SHIELD)} color={LOOK.soft} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Today's total, with how it compares to the usual day under it. */
function Numbers({ size, delta, ...p }: LayoutProps & { size: number; delta: string }) {
  return (
    <FlexWidget style={{ flexDirection: 'column' }}>
      {nameFits(p) ? null : <T text={p.v.label} size={12 * p.k} font="round" color={LOOK.link} lines={2} />}
      <T text={p.v.big} size={sizeToFit(p.v.big, size * p.k, p.room)} font="round" color={LOOK.ink} />
      {delta ? <T text={delta} size={12 * p.k} color={p.v.under ? LOOK.link : LOOK.goldText} lines={3} /> : null}
    </FlexWidget>
  );
}

function NumberLayout(p: LayoutProps) {
  const { v, k, room } = p;
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', justifyContent: 'space-between' }}>
      <Head {...p} />
      <Numbers {...p} size={30} delta={fits(v.delta, 12 * k, room, 2) ? v.delta : v.deltaShort} />
      {v.usualLabel ? (
        <FlexWidget style={{ flexDirection: 'column', flexGap: 4, width: 'match_parent' }}>
          <Bar share={v.fill} height={10} color={v.under ? LOOK.bar : LOOK.gold} />
          <T text={v.usualLabel} size={fits(v.usualLabel, 11 * k, room) ? 11 * k : 10} color={LOOK.soft} lines={2} />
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
        <T text={v.weekLabel} size={fits(v.weekLabel, 11 * k, COLUMN) ? 11 * k : 10} color={LOOK.soft} lines={2} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'flex-end', flexGap: 4 }}>
        <FlexWidget style={{ width: 'match_parent', height: BAR, flexDirection: 'row', alignItems: 'flex-end', flexGap: BAR_GAP }}>
          {v.days.map((d, i) => (
            <FlexWidget
              key={i}
              style={{
                flex: 1,
                height: Math.max(4, Math.round((d.minutes / top) * BAR)),
                borderRadius: 7,
                backgroundColor: v.usual > 0 && d.minutes > v.usual ? LOOK.gold : d.today ? LOOK.bar : '#8CE3D2',
              }}
            />
          ))}
        </FlexWidget>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: BAR_GAP }}>
          {v.days.map((d, i) => (
            <FlexWidget key={i} style={{ flex: 1, alignItems: 'center' }}>
              <T text={short ? d.letter.slice(0, 1) : d.letter} size={10 * k} color={d.today ? LOOK.ink : LOOK.soft} />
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
  const layout = { v: view, k: textScale(), room: width - EDGES };
  // "Your week" needs the width of four cells; narrower, it shows the number.
  const week = style === 'week' && width >= 250;
  return (
    <Card padding={{ x: PADDING, y: PADDING }} uri={appLink('today')}>
      {week ? <WeekLayout {...layout} /> : <NumberLayout {...layout} />}
    </Card>
  );
}
