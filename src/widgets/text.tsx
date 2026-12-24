import React from 'react';
import { PixelRatio } from 'react-native';
import { TextWidget } from 'react-native-android-widget';

/** The system's font size counts, up to a fifth larger: beyond that nothing fits in a widget. */
const MAX_TEXT_SCALE = 1.2;

export const textScale = (): number => Math.min(MAX_TEXT_SCALE, Math.max(1, PixelRatio.getFontScale()));

type TextProps = { text: string; size: number; color: `#${string}`; weight?: '400' | '700' | '800'; lines?: number };

/** Text on a widget. Sizes are in dp and already scaled (textScale), so Android must not scale them again. */
export function T({ text, size, color, weight = '400', lines = 1 }: TextProps) {
  return <TextWidget text={text} allowFontScaling={false} maxLines={lines} truncate="END" style={{ fontSize: size, fontWeight: weight, color }} />;
}
