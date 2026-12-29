import React from 'react';
import { PixelRatio } from 'react-native';
import { TextWidget } from 'react-native-android-widget';

/** The system's font size counts, up to a fifth larger: beyond that nothing fits in a widget. */
const MAX_TEXT_SCALE = 1.2;

export const textScale = (): number => Math.min(MAX_TEXT_SCALE, Math.max(1, PixelRatio.getFontScale()));

/** The letters of the app with less air around them (tools/turtle/fonts.py); app.config.ts puts the files in. */
const FONTS = { round: 'TurtleRound', plain: 'TurtleText' } as const;

type TextProps = { text: string; size: number; color: `#${string}`; /** `round`: titles, numbers and buttons. */ font?: keyof typeof FONTS; lines?: number };

/** Text on a widget. Sizes are in dp and already scaled (textScale), so Android must not scale them again. */
export function T({ text, size, color, font = 'plain', lines = 1 }: TextProps) {
  return <TextWidget text={text} allowFontScaling={false} maxLines={lines} truncate="END" style={{ fontSize: size, fontFamily: FONTS[font], color }} />;
}

/** About how wide a text is, in dp, with a little to spare. */
export const textWidth = (text: string, size: number): number => Math.ceil(text.length * size * 0.52) + 2;
