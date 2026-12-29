// Stands in for react-native-android-widget in the browser: the boxes a widget is made of, and its picture
// inside the app, drawn the way Android does it (widget-html.js).
import React from 'react';

const { html, widgetTree } = require('./widget-html');
// The letters the widgets use (assets/fonts).
require('expo-font').loadAsync({ TurtleRound: require('../assets/fonts/TurtleRound.ttf'), TurtleText: require('../assets/fonts/TurtleText.ttf') }).catch(() => undefined);

export const registerWidgetTaskHandler = () => {};
export const requestWidgetUpdate = async () => {};
export const FlexWidget = 'FlexWidget';
export const TextWidget = 'TextWidget';
export const SvgWidget = 'SvgWidget';
export const ImageWidget = 'ImageWidget';
export const OverlapWidget = 'OverlapWidget';

export function WidgetPreview({ renderWidget, width, height }) {
  const __html = html(widgetTree(renderWidget({ width, height })), 1);
  return React.createElement('div', { 'data-widget': '', style: { width, height }, dangerouslySetInnerHTML: { __html } });
}
