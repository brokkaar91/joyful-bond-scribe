import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import { Thing, type ThingName } from '@/turtle';

const TABS: Record<string, ThingName> = { today: 'home', deal: 'deal', race: 'flag', week: 'week', more: 'more' };

/** Height of the bar above the safe area, for screens to pad their content. */
export const TAB_BAR_HEIGHT = 74;

/** Today · Deal · Race · Week · More. Where you are stands on mint. */
export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: c.glassSoft, borderColor: c.glassBorder, paddingBottom: insets.bottom + space.xs }]}>
      {state.routes.map((route, index) => {
        const thing = TABS[route.name];
        if (!thing) return null;
        const label = descriptors[route.key]!.options.title ?? route.name;
        const focused = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            style={[styles.tab, focused && { backgroundColor: c.accentTint }]}
          >
            <Thing name={thing} size={27} style={{ opacity: focused ? 1 : 0.72 }} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[t.caption, { fontSize: 12, lineHeight: 15, fontFamily: focused ? t.label?.fontFamily : t.caption?.fontFamily, color: focused ? c.textPrimary : c.textSecondary }]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 6, paddingHorizontal: 6, gap: 2 },
  tab: { flex: 1, minHeight: MIN_TOUCH + 10, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
});
