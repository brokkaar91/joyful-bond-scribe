import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radius, space, useTheme } from '@/theme';

/** A card: a round line around it and a thicker edge it stands on, like everything in the game. */
export default function GlassCard({
  children,
  style,
  padded = true,
  ...rest
}: ViewProps & { padded?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View
      {...rest}
      style={[
        styles.card,
        { backgroundColor: c.glass, borderColor: c.glassBorder },
        // Unpadded cards set their own edges; a padding of 0 here would win
        // over their paddingHorizontal on some renderers.
        padded && { padding: space.lg },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 2, borderBottomWidth: 5 },
});
