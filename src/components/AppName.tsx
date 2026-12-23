import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { isUnnamed } from '@/lib/appName';

import AppLabel, { useDrawnByPhone } from './AppLabel';

/** An app's name in a list. An iPhone that keeps the name to itself draws it there instead of us. */
export default function AppName({
  packageName,
  label,
  style,
  numberOfLines,
}: {
  packageName: string;
  label: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const drawn = useDrawnByPhone(packageName);
  if (drawn && isUnnamed(packageName)) {
    const { fontSize = 16, color, flex } = StyleSheet.flatten(style) ?? {};
    return (
      <View style={{ flex, alignSelf: 'stretch', justifyContent: 'center' }}>
        <AppLabel packageName={packageName} part="name" size={fontSize} color={typeof color === 'string' ? color : undefined} />
      </View>
    );
  }
  return (
    <Text numberOfLines={numberOfLines} style={style}>
      {label}
    </Text>
  );
}
