import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget } from 'react-native-android-widget';

import { appLink } from '@/config/trial';
import { tr } from '@/i18n';
import { formatDuration, sizeToFit } from '@/lib/format';
import { fits } from '@/lib/screenTimeWidget';
import { mostUrgent, shortTime, type AppLeft, type focusLeft, type TimeLeft, type Tone } from '@/lib/timeLeft';

import { SHIELD_SVG, TONES, brandSvg, ringSvg, shieldSvg } from './drawings';
import { T, textScale } from './text';

/**
 * The all-in-one widget (Geoff, 2026-12-24: "Alles in één"). Above: a ring per
 * app with what is left of its App limit today, and the shield emptying with
 * all of them together. Below: Focus with one tap, and while one runs a green
 * bar with how long it still takes. Everything comes in as props: the widget
 * never reads the app's stores.
 */
export type TimeLeftWidgetProps = {
  /** Null: no app has a limit yet. */
  time: TimeLeft | null;
  /** Without usage access nothing can be measured, so no minutes are shown. */
  measured: boolean;
  /** The phone's own app icons (PNG, base64). */
  icons: Record<string, string>;
  focus: ReturnType<typeof focusLeft>;
  /** One agreement per app: turns instead of minutes, and "Quiet" instead of Focus. */
  deals?: boolean;
  widthDp: number;
  heightDp: number;
};

export const FOCUS_OPTIONS = [15, 30, 60, 120] as const;

const WHITE = '#F3F6FF';
const SOFT = '#A7B0C8';
const MINT = TONES.ok;
/** The most rings side by side: more and they are too small to read. */
const MAX_RINGS = 4;
const MIN_RING = 32;
/** A ring may be this small when the minutes stand under it. */
const LABELED_RING = 28;
const MIN_TOUCH = 46;

type Room = { /** Text scale. */ k: number; /** Inside, in dp. */ room: number; height: number };

/** About how wide a text is, in dp, with a little to spare. */
const textWidth = (text: string, size: number) => Math.ceil(text.length * size * 0.56) + 2;

const open = (uri: string) => ({ clickAction: 'OPEN_URI', clickActionData: { uri } });

function Bar({ share, color, track, height }: { share: number; color: `#${string}`; track: `#${string}`; height: number }) {
  const full = Math.round(Math.min(1, Math.max(0, share)) * 100);
  return (
    <FlexWidget style={{ width: 'match_parent', height, borderRadius: height / 2, backgroundColor: track, flexDirection: 'row' }}>
      {full > 0 ? <FlexWidget style={{ flex: Math.max(4, full), height, borderRadius: height / 2, backgroundColor: color }} /> : null}
      {full < 100 ? <FlexWidget style={{ flex: Math.max(1, 100 - full), height }} /> : null}
    </FlexWidget>
  );
}

function AppPicture({ app, icon, size, used }: { app: { pkg: string; label: string }; icon?: string; size: number; used: boolean }) {
  const known = icon ? null : brandSvg(app.pkg);
  return (
    <OverlapWidget style={{ width: size, height: size }}>
      {icon ? (
        <ImageWidget image={`data:image/png;base64,${icon}`} imageWidth={size} imageHeight={size} radius={size * 0.26} style={{ width: size, height: size }} />
      ) : known ? (
        <SvgWidget svg={known} style={{ width: size, height: size }} />
      ) : (
        <FlexWidget style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: '#2A3147', justifyContent: 'center', alignItems: 'center' }}>
          <T text={app.label.charAt(0).toUpperCase()} size={size * 0.5} weight="700" color={WHITE} />
        </FlexWidget>
      )}
      {/* Used up for today: the icon steps back. */}
      {used ? <FlexWidget style={{ width: size, height: size, borderRadius: size * 0.26, backgroundColor: 'rgba(11, 15, 28, 0.62)' }} /> : null}
    </OverlapWidget>
  );
}

function Ring({ app, icon, size }: { app: AppLeft; icon?: string; size: number }) {
  return (
    <OverlapWidget style={{ width: size, height: size }}>
      <SvgWidget svg={ringSvg(app.share, app.tone)} style={{ width: size, height: size }} />
      <FlexWidget style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
        <AppPicture app={app} icon={icon} size={Math.round(size * 0.57)} used={app.tone === 'out'} />
      </FlexWidget>
    </OverlapWidget>
  );
}

const leftText = (min: number) => (min > 0 ? tr('{time} left', { time: formatDuration(min) }) : tr('Used up'));

/** Turns are counted, not poured: one piece of the bar per turn. */
function Pieces({ left, of, color, height }: { left: number; of: number; color: `#${string}`; height: number }) {
  return (
    <FlexWidget style={{ width: 'match_parent', height, flexDirection: 'row', flexGap: 5 }}>
      {Array.from({ length: of }, (_, i) => (
        <FlexWidget key={i} style={{ flex: 1, height, borderRadius: height / 2, backgroundColor: i < left ? color : '#20263A' }} />
      ))}
    </FlexWidget>
  );
}

/** One app, or one limit for all of them: the emptying shield, a name, what is left and a bar over the full width. */
function One({ name, left, share, tone, picture, icon, large = false, long, pieces = 0, k, room }: { name: string; left: number; share: number; tone: Tone; long?: string; /** Turns: how many the bar is made of. */ pieces?: number; picture: React.JSX.Element; icon?: React.JSX.Element; large?: boolean; k: number; room: number }) {
  // The name next to it goes first: what is left steps down a size when both don't fit.
  const words = long ?? leftText(left);
  const nameSize = (large ? 15 : 13) * k;
  const sizes = [...(large ? [22, 19] : []), 16, 14, 12];
  const largest = (spare: number) => sizes.find((s) => fits(name, nameSize, spare - textWidth(words, s * k) * 0.92));
  // Too narrow for all three: the picture gives way to the name.
  const withIcon = icon ? largest(room - 40) : undefined;
  const size = withIcon ?? largest(room - 8) ?? 12;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 12 }}>
      {picture}
      <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 7 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
          {withIcon ? icon : null}
          <FlexWidget style={{ flex: 1 }}>
            <T text={name} size={nameSize} weight="700" color="#E2E7F5" />
          </FlexWidget>
          <T text={words} size={size * k} weight="800" color={tone === 'out' ? SOFT : WHITE} />
        </FlexWidget>
        {pieces > 0 ? <Pieces left={left} of={pieces} color={TONES[tone]} height={large ? 12 : 10} /> : <Bar share={share} color={TONES[tone]} track="#20263A" height={large ? 12 : 10} />}
      </FlexWidget>
    </FlexWidget>
  );
}

/** The shield with two lines next to it: nothing set yet, or a new day. */
function Message({ title, text, shield, k, room, height, pictures }: { title: string; text: string; shield: string; pictures?: React.JSX.Element[] } & Room) {
  // Large text on a small widget: the first line says enough, so Focus below keeps its place.
  const words = room - 46;
  const lines = (s: string, size: number) => (fits(s, size, words) ? 1 : 2) * size * 1.35;
  const both = lines(title, 14 * k) + lines(text, 11 * k) <= height;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 12 }}>
      <SvgWidget svg={shield} style={{ width: 34, height: 41 }} />
      <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 1 }}>
        <T text={title} size={14 * k} weight="700" color={WHITE} lines={2} />
        {both ? <T text={text} size={11 * k} color={SOFT} lines={2} /> : null}
      </FlexWidget>
      {pictures && pictures.length > 0 ? <FlexWidget style={{ flexDirection: 'row', flexGap: 5 }}>{pictures}</FlexWidget> : null}
    </FlexWidget>
  );
}

function Rings({ time, icons, k, room, height }: { time: TimeLeft; icons: Record<string, string> } & Room) {
  const total = time.total ?? formatDuration(time.left);
  const small = time.unit ?? tr('left today');
  const totalSize = sizeToFit(total, 16 * k, 74);
  const words = Math.max(textWidth(total, totalSize), textWidth(small, 10 * k) * 0.92);
  const space = room - (30 + 8 + words) - 10;
  // As many rings as there is room for, and those as large as fits.
  let count = Math.min(MAX_RINGS, time.apps.length);
  const across = (n: number) => Math.floor((space - (n - 1) * 8) / n);
  while (count > 2 && across(count) < MIN_RING) count -= 1;
  const labels = height >= LABELED_RING + 3 + 15 * k;
  const size = Math.max(26, Math.min(52, across(count), Math.floor(height - (labels ? 3 + 15 * k : 0))));
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <SvgWidget svg={shieldSvg(time)} style={{ width: 30, height: 36 }} />
        <FlexWidget style={{ width: words, flexDirection: 'column' }}>
          <T text={total} size={totalSize} weight="800" color={time.tone === 'out' ? SOFT : WHITE} />
          <T text={small} size={10 * k} color={SOFT} />
        </FlexWidget>
      </FlexWidget>
      {mostUrgent(time.apps, count).map((app) => (
        <FlexWidget key={app.pkg} style={{ width: size + 6, flexDirection: 'column', alignItems: 'center', flexGap: 3 }}>
          <Ring app={app} icon={icons[app.pkg]} size={size} />
          {labels ? <T text={app.words?.short ?? shortTime(app.left)} size={sizeToFit(app.words?.short ?? shortTime(app.left), 11 * k, size + 8)} weight="700" color={app.tone === 'out' ? '#8E97AE' : '#E2E7F5'} /> : null}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** The top half: what is left, or what to do first. */
function topHalf({ time, measured, icons, deals, ...space }: Pick<TimeLeftWidgetProps, 'time' | 'measured' | 'icons' | 'deals'> & Room): { uri: string; picture: React.JSX.Element } {
  const { k, room } = space;
  if (!measured) {
    return { uri: appLink('health'), picture: <Message {...space} shield={SHIELD_SVG} title={tr('Allow usage access')} text={tr('Then ScreenLimit can show what is left.')} /> };
  }
  if (!time && deals) {
    return { uri: appLink('settings/apps'), picture: <Message {...space} shield={SHIELD_SVG} title={tr('Choose your apps')} text={tr('Then you see here what you have left.')} /> };
  }
  if (!time) {
    return { uri: appLink('settings/budget'), picture: <Message {...space} shield={SHIELD_SVG} title={tr('Give your apps a limit')} text={tr('Then you see here how much is left.')} /> };
  }
  const uri = appLink('today');
  if (time.kept !== null) {
    // Nothing used yet today, so every ring is full: what you kept yesterday says more.
    const title = tr('You kept {time} yesterday', { time: formatDuration(time.kept) });
    const text = tr('{time} for today', { time: formatDuration(time.left) });
    // The apps next to it only where the words keep their place: shield and gaps 58, three icons 82.
    const spare = room - 58 - 82;
    const shown = fits(title, 14 * k, spare, 2) && fits(text, 11 * k, spare) ? mostUrgent(time.apps, 3) : [];
    return {
      uri,
      picture: (
        <Message
          {...space}
          shield={shieldSvg(time)}
          title={title}
          text={text}
          pictures={shown.map((app) => <AppPicture key={app.pkg} app={app} icon={icons[app.pkg]} size={24} used={false} />)}
        />
      ),
    };
  }
  const only = time.apps[0];
  if (!only) {
    const picture = <SvgWidget svg={shieldSvg(time)} style={{ width: 34, height: 41 }} />;
    return { uri, picture: <One name={tr('All your apps')} left={time.left} share={time.share} tone={time.tone} k={k} room={room - 46} picture={picture} /> };
  }
  // One app: no ring in a corner with a hole next to it, but the whole width for that app (Geoff, 2026-12-25).
  if (time.apps.length === 1) {
    const large = space.height >= 48 * k;
    const high = large ? 48 : 41;
    const wide = Math.round((high * 34) / 41);
    const picture = <SvgWidget svg={shieldSvg(time)} style={{ width: wide, height: high }} />;
    const icon = <AppPicture app={only} icon={icons[only.pkg]} size={24} used={only.tone === 'out'} />;
    return { uri, picture: <One name={only.label} left={only.left} share={only.share} tone={only.tone} long={only.words?.long} pieces={only.words ? only.limit : 0} k={k} room={room - wide - 12} picture={picture} icon={icon} large={large} /> };
  }
  return { uri, picture: <Rings time={time} icons={icons} {...space} /> };
}

/** Focus with one tap: as many of the four times as keep a button you can hit. */
function FocusButtons({ k, room, height, deals = false }: Room & { deals?: boolean }) {
  const label = deals ? tr('Quiet') : tr('Focus');
  const words = textWidth(label, 13 * k);
  const big = { 15: '15', 30: '30', 60: '60', 120: deals ? '2' : tr('{h} h', { h: 2 }) };
  const small = { 15: tr('min'), 30: tr('min'), 60: tr('min'), 120: deals ? tr('hours') : tr('Study') };
  const across = (n: number) => (room - words - n * 7) / n;
  const options = across(4) >= MIN_TOUCH ? FOCUS_OPTIONS : FOCUS_OPTIONS.slice(0, 3);
  const inside = across(options.length) - 4;
  const twoLines = height >= 40 * k;
  return (
    <FlexWidget style={{ width: 'match_parent', height, flexDirection: 'row', alignItems: 'center', flexGap: 7 }}>
      <FlexWidget style={{ width: words }}>
        <T text={label} size={13 * k} weight="700" color="#E2E7F5" />
      </FlexWidget>
      {options.map((m) => (
        <FlexWidget
          key={m}
          {...open(appLink(`focus?minutes=${m}`))}
          style={{ flex: 1, height, borderRadius: 16, backgroundColor: '#161C2B', borderWidth: 1, borderColor: '#2A3147', justifyContent: 'center', alignItems: 'center', flexDirection: 'column' }}
        >
          <T text={big[m]} size={sizeToFit(big[m], 17 * k, inside)} weight="800" color={WHITE} />
          {twoLines ? <T text={small[m]} size={sizeToFit(small[m], 10 * k, inside)} color={SOFT} /> : null}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** While a Focus runs: a green bar that empties, with how long it still takes. A tap opens ScreenLimit. */
function FocusBar({ focus, k, room, height, deals = false }: { focus: NonNullable<TimeLeftWidgetProps['focus']>; deals?: boolean } & Room) {
  const inside = room - 26;
  const spare = inside - textWidth(focus.left, 15 * k) - 8;
  // Narrow and large text: how long it still takes matters most, so the words next to it go first.
  const until = [focus.until, deals ? tr('Closed') : tr('Focus')].find((words) => fits(words, 12 * k, spare)) ?? '';
  return (
    <FlexWidget
      {...open(appLink('focus?stop=1'))}
      style={{ width: 'match_parent', height, borderRadius: 16, backgroundColor: '#0D2B23', borderWidth: 1, borderColor: '#2F8F6E', paddingHorizontal: 12, justifyContent: 'center', flexDirection: 'column', flexGap: height >= 46 ? 6 : 3 }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <FlexWidget style={{ flex: 1 }}>
          <T text={until} size={12 * k} weight="700" color={MINT} />
        </FlexWidget>
        <T text={focus.left} size={15 * k} weight="800" color={WHITE} />
      </FlexWidget>
      <Bar share={focus.share} color={MINT} track="#1C4A3B" height={height >= 46 ? 9 : 7} />
    </FlexWidget>
  );
}

/** Whose widget this is: the shield and the name, in the middle at the top (Geoff, 2026-12-25). */
function Name({ size }: { size: number }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexGap: 5 }}>
      <SvgWidget svg={SHIELD_SVG} style={{ width: Math.round(size * 1.05), height: Math.round(size * 1.26) }} />
      <FlexWidget style={{ flexDirection: 'row' }}>
        <T text="Screen" size={size} weight="800" color={WHITE} />
        <T text="Limit" size={size} weight="800" color="#A98BFF" />
      </FlexWidget>
    </FlexWidget>
  );
}

export function TimeLeftWidget({ time, measured, icons, focus, deals = false, widthDp, heightDp }: TimeLeftWidgetProps) {
  const k = textScale();
  // A launcher that doesn't know the size yet says 0: draw for four by two ordinary cells.
  const width = widthDp > 0 ? widthDp : 320;
  const height = heightDp > 0 ? heightDp : 164;
  const low = height < 150;
  const padding = low ? 10 : 14;
  const gap = low ? 6 : 9;
  const room = width - 2 * (padding + 1);
  const inside = height - 2 * (padding + 1);
  const below = Math.max(low ? 34 : MIN_TOUCH, Math.min(62, Math.round(inside * 0.36)));
  // The name sits closer to the top edge than the rest.
  const NAME_TOP = 7;
  const all = inside - below - 2 * gap - 1 + padding - NAME_TOP;
  // The name takes a line of its own, unless the widget is made so low that the rings would suffer.
  const nameSize = (all >= 74 * k ? 14 : 12) * k;
  const nameLine = Math.ceil(nameSize * 1.35) + 3;
  const named = all - nameLine >= LABELED_RING + 3 + 15 * k;
  const above = named ? all - nameLine : all - padding + NAME_TOP;
  const top = topHalf({ time, measured, icons, deals, k, room, height: above });
  return (
    <FlexWidget
      style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', paddingHorizontal: padding, paddingBottom: padding, paddingTop: named ? NAME_TOP : padding, borderRadius: 26, backgroundColor: '#0B0F1C', borderWidth: 1, borderColor: '#262C3D' }}
    >
      {named ? <Name size={nameSize} /> : null}
      <FlexWidget {...open(top.uri)} style={{ width: 'match_parent', flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
        {top.picture}
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', height: 1, marginVertical: gap, backgroundColor: '#22293B' }} />
      {focus ? <FocusBar focus={focus} deals={deals} k={k} room={room} height={below} /> : <FocusButtons deals={deals} k={k} room={room} height={below} />}
    </FlexWidget>
  );
}
