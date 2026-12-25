import React from 'react';
import { FlexWidget, ImageWidget, OverlapWidget, SvgWidget } from 'react-native-android-widget';

import { appLink } from '@/config/trial';
import { tr } from '@/i18n';
import { sizeToFit } from '@/lib/format';
import { fits } from '@/lib/screenTimeWidget';
import { mostUrgent, type AppLeft, type Bar as ClosedBar, type TurnsView } from '@/lib/timeLeft';

import { MINT, SHIELD_SVG, TONES, brandSvg, ringSvg, shieldSvg } from './drawings';
import { T, textScale } from './text';

/**
 * The all-in-one widget (Geoff, 2026-12-24: "Alles in één"). Above: a ring per
 * app with how often it is still okay today, and the shield emptying with all
 * of them together. Below: "Quiet" with one tap, and while everything is
 * closed a green bar with how long it still takes. Everything comes in as
 * props: the widget never reads the app's stores.
 */
export type TimeLeftWidgetProps = {
  /** Null: no app has an agreement yet. */
  turns: TurnsView | null;
  /** The phone's own app icons (PNG, base64). */
  icons: Record<string, string>;
  /** "Quiet time" or a set time that closes them all. */
  bar: ClosedBar | null;
  widthDp: number;
  heightDp: number;
};

export const QUIET_OPTIONS = [15, 30, 60, 120] as const;

const WHITE = '#F3F6FF';
const SOFT = '#A7B0C8';
/** The most rings side by side: more and they are too small to read. */
const MAX_RINGS = 4;
const MIN_RING = 32;
/** A ring may be this small when what is left stands under it. */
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

/** One app: the emptying shield, its name, what is left and a bar over the full width. */
function One({ app, picture, icon, large = false, k, room }: { app: AppLeft; picture: React.JSX.Element; icon: React.JSX.Element; large?: boolean; k: number; room: number }) {
  // The name next to it goes first: what is left steps down a size when both don't fit.
  const nameSize = (large ? 15 : 13) * k;
  const sizes = [...(large ? [22, 19] : []), 16, 14, 12];
  const largest = (spare: number) => sizes.find((s) => fits(app.label, nameSize, spare - textWidth(app.long, s * k) * 0.92));
  // Too narrow for all three: the picture gives way to the name.
  const withIcon = largest(room - 40);
  const size = withIcon ?? largest(room - 8) ?? 12;
  const height = large ? 12 : 10;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 12 }}>
      {picture}
      <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 7 }}>
        <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
          {withIcon ? icon : null}
          <FlexWidget style={{ flex: 1 }}>
            <T text={app.label} size={nameSize} weight="700" color="#E2E7F5" />
          </FlexWidget>
          <T text={app.long} size={size * k} weight="800" color={app.tone === 'out' ? SOFT : WHITE} />
        </FlexWidget>
        {app.of > 0 ? <Pieces left={app.left} of={app.of} color={TONES[app.tone]} height={height} /> : <Bar share={app.share} color={TONES[app.tone]} track="#20263A" height={height} />}
      </FlexWidget>
    </FlexWidget>
  );
}

/** The shield with two lines next to it: nothing chosen yet. */
function Message({ title, text, k, room, height }: { title: string; text: string } & Room) {
  // Large text on a small widget: the first line says enough, so the buttons below keep their place.
  const words = room - 46;
  const lines = (s: string, size: number) => (fits(s, size, words) ? 1 : 2) * size * 1.35;
  const both = lines(title, 14 * k) + lines(text, 11 * k) <= height;
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 12 }}>
      <SvgWidget svg={SHIELD_SVG} style={{ width: 34, height: 41 }} />
      <FlexWidget style={{ flex: 1, flexDirection: 'column', flexGap: 1 }}>
        <T text={title} size={14 * k} weight="700" color={WHITE} lines={2} />
        {both ? <T text={text} size={11 * k} color={SOFT} lines={2} /> : null}
      </FlexWidget>
    </FlexWidget>
  );
}

function Rings({ turns, icons, k, room, height }: { turns: TurnsView; icons: Record<string, string> } & Room) {
  const { total, unit: small } = turns;
  const totalSize = sizeToFit(total, 16 * k, 74);
  const words = Math.max(textWidth(total, totalSize), textWidth(small, 10 * k) * 0.92);
  const space = room - (30 + 8 + words) - 10;
  // As many rings as there is room for, and those as large as fits.
  let count = Math.min(MAX_RINGS, turns.apps.length);
  const across = (n: number) => Math.floor((space - (n - 1) * 8) / n);
  while (count > 2 && across(count) < MIN_RING) count -= 1;
  const labels = height >= LABELED_RING + 3 + 15 * k;
  const size = Math.max(26, Math.min(52, across(count), Math.floor(height - (labels ? 3 + 15 * k : 0))));
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <FlexWidget style={{ flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <SvgWidget svg={shieldSvg(turns)} style={{ width: 30, height: 36 }} />
        <FlexWidget style={{ width: words, flexDirection: 'column' }}>
          <T text={total} size={totalSize} weight="800" color={turns.tone === 'out' ? SOFT : WHITE} />
          <T text={small} size={10 * k} color={SOFT} />
        </FlexWidget>
      </FlexWidget>
      {mostUrgent(turns.apps, count).map((app) => (
        <FlexWidget key={app.pkg} style={{ width: size + 6, flexDirection: 'column', alignItems: 'center', flexGap: 3 }}>
          <Ring app={app} icon={icons[app.pkg]} size={size} />
          {labels ? <T text={app.short} size={sizeToFit(app.short, 11 * k, size + 8)} weight="700" color={app.tone === 'out' ? '#8E97AE' : '#E2E7F5'} /> : null}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** The top half: what is left, or what to do first. */
function topHalf({ turns, icons, ...space }: Pick<TimeLeftWidgetProps, 'turns' | 'icons'> & Room): { uri: string; picture: React.JSX.Element } {
  const { k, room } = space;
  const only = turns?.apps[0];
  if (!turns || !only) {
    return { uri: appLink('settings/apps'), picture: <Message {...space} title={tr('Choose your apps')} text={tr('Then you see here what you have left.')} /> };
  }
  const uri = appLink('today');
  if (turns.apps.length > 1) return { uri, picture: <Rings turns={turns} icons={icons} {...space} /> };
  // One app: no ring in a corner with a hole next to it, but the whole width for that app (Geoff, 2026-12-25).
  const large = space.height >= 48 * k;
  const high = large ? 48 : 41;
  const wide = Math.round((high * 34) / 41);
  const picture = <SvgWidget svg={shieldSvg(turns)} style={{ width: wide, height: high }} />;
  const icon = <AppPicture app={only} icon={icons[only.pkg]} size={24} used={only.tone === 'out'} />;
  return { uri, picture: <One app={only} k={k} room={room - wide - 12} picture={picture} icon={icon} large={large} /> };
}

/** "Quiet time" with one tap: as many of the four times as keep a button you can hit. */
function QuietButtons({ k, room, height }: Room) {
  const label = tr('Quiet');
  const words = textWidth(label, 13 * k);
  const big = { 15: '15', 30: '30', 60: '60', 120: '2' };
  const small = { 15: tr('min'), 30: tr('min'), 60: tr('min'), 120: tr('hours') };
  const across = (n: number) => (room - words - n * 7) / n;
  const options = across(4) >= MIN_TOUCH ? QUIET_OPTIONS : QUIET_OPTIONS.slice(0, 3);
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

/** Closed for a while: a green bar that empties, with how long it still takes. A tap opens ScreenLimit. */
function QuietBar({ bar, k, room, height }: { bar: ClosedBar } & Room) {
  const inside = room - 26;
  const spare = inside - textWidth(bar.left, 15 * k) - 8;
  // Narrow and large text: how long it still takes matters most, so the words next to it go first.
  const until = [bar.until, tr('Closed')].find((words) => fits(words, 12 * k, spare)) ?? '';
  return (
    <FlexWidget
      {...open(appLink('focus?stop=1'))}
      style={{ width: 'match_parent', height, borderRadius: 16, backgroundColor: '#0D2B23', borderWidth: 1, borderColor: '#2F8F6E', paddingHorizontal: 12, justifyContent: 'center', flexDirection: 'column', flexGap: height >= 46 ? 6 : 3 }}
    >
      <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
        <FlexWidget style={{ flex: 1 }}>
          <T text={until} size={12 * k} weight="700" color={MINT} />
        </FlexWidget>
        <T text={bar.left} size={15 * k} weight="800" color={WHITE} />
      </FlexWidget>
      <Bar share={bar.share} color={MINT} track="#1C4A3B" height={height >= 46 ? 9 : 7} />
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

export function TimeLeftWidget({ turns, icons, bar, widthDp, heightDp }: TimeLeftWidgetProps) {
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
  const top = topHalf({ turns, icons, k, room, height: above });
  return (
    <FlexWidget
      style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', paddingHorizontal: padding, paddingBottom: padding, paddingTop: named ? NAME_TOP : padding, borderRadius: 26, backgroundColor: '#0B0F1C', borderWidth: 1, borderColor: '#262C3D' }}
    >
      {named ? <Name size={nameSize} /> : null}
      <FlexWidget {...open(top.uri)} style={{ width: 'match_parent', flex: 1, flexDirection: 'column', justifyContent: 'center' }}>
        {top.picture}
      </FlexWidget>
      <FlexWidget style={{ width: 'match_parent', height: 1, marginVertical: gap, backgroundColor: '#22293B' }} />
      {bar ? <QuietBar bar={bar} k={k} room={room} height={below} /> : <QuietButtons k={k} room={room} height={below} />}
    </FlexWidget>
  );
}
