import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * The stroke icons from the v2 mockup. Decorative by default: give the
 * surrounding button or row the accessibility label, not the icon.
 */
export type IconName =
  | 'home'
  | 'gift'
  | 'key'
  | 'help'
  | 'play'
  | 'dice'
  | 'star'
  | 'shield'
  | 'bars'
  | 'gear'
  | 'filter'
  | 'bulb'
  | 'globe'
  | 'lock'
  | 'moon'
  | 'cal'
  | 'book'
  | 'chev'
  | 'back'
  | 'plus'
  | 'minus'
  | 'msg'
  | 'search'
  | 'wave'
  | 'alert'
  | 'check'
  | 'eye'
  | 'close'
  | 'film'
  | 'walk'
  | 'tv'
  | 'ball'
  | 'game'
  | 'bag'
  | 'chevDown'
  | 'code'
  | 'pen'
  | 'copy'
  | 'share'
  | 'clock'
  | 'cup'
  | 'swap'
  | 'music'
  | 'people'
  | 'phone';

export default function Icon({
  name,
  size = 20,
  color,
  strokeWidth = 1.9,
}: {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {glyph(name, p)}
    </Svg>
  );
}

type P = { stroke: string; strokeWidth: number; strokeLinecap: 'round'; strokeLinejoin: 'round'; fill: string };

function glyph(name: IconName, p: P): React.ReactNode {
  switch (name) {
    case 'help':
      return <Path {...p} d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />;
    case 'play':
      return <Path {...p} d="M8 5l11 7-11 7z" />;
    case 'clock':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="9" />
          <Path {...p} d="M12 7v5l3.2 2" />
        </>
      );
    case 'swap':
      return <Path {...p} d="M20 11a8 8 0 0 0-14.3-4.3L4 8.5M4 4.5v4h4M4 13a8 8 0 0 0 14.3 4.3L20 15.5M20 19.5v-4h-4" />;
    case 'cup':
      return <Path {...p} d="M5 9h12v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 10.5h1.5a2.2 2.2 0 0 1 0 4.5H17M9 3.5v2M13 3.5v2" />;
    case 'music':
      return (
        <>
          <Path {...p} d="M9.5 17.5V5.5L20 3.5v12" />
          <Circle {...p} cx="7" cy="17.5" r="2.5" />
          <Circle {...p} cx="17.5" cy="15.5" r="2.5" />
        </>
      );
    case 'people':
      return (
        <>
          <Circle {...p} cx="9" cy="8.5" r="3.5" />
          <Path {...p} d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M15.5 5.3a3.5 3.5 0 0 1 0 6.4M18 14.6c2.2.8 3.5 2.8 3.5 5.4" />
        </>
      );
    case 'phone':
      return <Path {...p} d="M21 16.4v2.7a1.9 1.9 0 0 1-2 1.9A17 17 0 0 1 3 5a1.9 1.9 0 0 1 1.9-2h2.7a1.8 1.8 0 0 1 1.8 1.5c.1.9.3 1.7.6 2.5a1.8 1.8 0 0 1-.4 1.9l-1.1 1.1a14 14 0 0 0 5.5 5.5l1.1-1.1a1.8 1.8 0 0 1 1.9-.4c.8.3 1.6.5 2.5.6a1.8 1.8 0 0 1 1.5 1.8z" />;
    case 'key':
      return <Path {...p} d="M14 10a5 5 0 1 1-1.5-3.5L21 15v4h-4v-2h-2v-2h-2zM8 10h.01" />;
    case 'dice':
      return <Path {...p} d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" />;
    case 'gift':
      return <Path {...p} d="M4 11h16v10H4zM2 7h20v4H2zM12 7v14M12 7S10 3 7.5 3.5 7 7 12 7zM12 7s2-4 4.5-3.5S17 7 12 7z" />;
    case 'star':
      return <Path {...p} d="M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.6-4.1 6.1-.6z" />;
    case 'home':
      return <Path {...p} d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />;
    case 'shield':
      return <Path {...p} d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z" />;
    case 'bars':
      return <Path {...p} d="M4 20V10M10 20V4M16 20v-7M22 20H2" />;
    case 'gear':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="3" />
          <Path
            {...p}
            d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
          />
        </>
      );
    case 'filter':
      return <Path {...p} d="M4 5h16l-6 8v5l-4 2v-7z" />;
    case 'bulb':
      return <Path {...p} d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />;
    case 'globe':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="9" />
          <Path {...p} d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </>
      );
    case 'lock':
      return (
        <>
          <Rect {...p} x="4" y="11" width="16" height="10" rx="2.5" />
          <Path {...p} d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      );
    case 'moon':
      return <Path {...p} d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />;
    case 'cal':
      return (
        <>
          <Rect {...p} x="3" y="5" width="18" height="16" rx="3" />
          <Path {...p} d="M3 10h18M8 3v4M16 3v4" />
        </>
      );
    case 'code':
      return <Path {...p} d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14" />;
    case 'pen':
      return <Path {...p} d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3zM14.5 7.5l3 3" />;
    case 'copy':
      return <Path {...p} d="M9 9h11v11H9zM5 15H4V4h11v1" />;
    case 'book':
      return <Path {...p} d="M12 7c-2-1.5-5-2-8-2v13c3 0 6 .5 8 2 2-1.5 5-2 8-2V5c-3 0-6 .5-8 2zM12 7v13" />;
    case 'chev':
      return <Path {...p} d="m9 6 6 6-6 6" />;
    case 'back':
      return <Path {...p} d="m15 6-6 6 6 6" />;
    case 'minus':
      return <Path {...p} d="M5 12h14" />;
    case 'plus':
      return <Path {...p} d="M12 5v14M5 12h14" />;
    case 'share':
      return <Path {...p} d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7" />;
    case 'msg':
      return <Path {...p} d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />;
    case 'search':
      return (
        <>
          <Circle {...p} cx="11" cy="11" r="7" />
          <Path {...p} d="m20 20-3.5-3.5" />
        </>
      );
    case 'wave':
      return <Path {...p} d="M3 12h3l3-7 4 14 3-7h5" />;
    case 'alert':
      return <Path {...p} d="M12 3 2 20h20zM12 10v4M12 17.5v.5" />;
    case 'check':
      return <Path {...p} d="m5 12 5 5L20 7" />;
    case 'game':
      return (
        <>
          <Rect {...p} x="2.5" y="7" width="19" height="11" rx="5.5" />
          <Path {...p} d="M7 10.5v4M5 12.5h4M15.5 11.5h.01M18 13.5h.01" />
        </>
      );
    case 'bag':
      return <Path {...p} d="M5 8h14l-1.2 12H6.2zM9 8V6.5a3 3 0 0 1 6 0V8" />;
    case 'chevDown':
      return <Path {...p} d="m6 9 6 6 6-6" />;
    case 'film':
      return (
        <>
          <Rect {...p} x="3" y="5" width="18" height="14" rx="2" />
          <Path {...p} d="M7 5v14M17 5v14M3 12h18" />
        </>
      );
    case 'walk':
      return (
        <>
          <Circle {...p} cx="13" cy="4.5" r="1.8" />
          <Path {...p} d="m10 21 2-6 3 3v3M9 11l3-3 3 3 3 1M12 8l-1 6" />
        </>
      );
    case 'tv':
      return (
        <>
          <Rect {...p} x="3" y="6" width="18" height="12" rx="2" />
          <Path {...p} d="m8 2 4 4 4-4M8 21h8" />
        </>
      );
    case 'ball':
      return (
        <>
          <Circle {...p} cx="12" cy="12" r="9" />
          <Path {...p} d="m12 7 4 3-1.5 4.5h-5L8 10zM12 3v4M16 10l4.5-1.5M14.5 14.5 17 19M9.5 14.5 7 19M8 10 3.5 8.5" />
        </>
      );
    case 'eye':
      return (
        <>
          <Path {...p} d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <Circle {...p} cx="12" cy="12" r="3" />
        </>
      );
    case 'close':
      return <Path {...p} d="M6 6l12 12M18 6 6 18" />;
  }
}
