import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import GradientFill from './GradientFill';
import Icon, { type IconName } from './Icon';

/** Only these routes are tabs; the others (settings, path) are reached from them. */
const TABS: Record<string, IconName> = { today: 'home', blocks: 'shield', week: 'bars' };

/** Height of the bar above the safe area, for screens to pad their content. */
export const TAB_BAR_HEIGHT = 72;

/** The v2 bar: Today · Blocks · Insights, docked to the bottom. */
export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: 'rgba(7,10,18,0.98)', borderTopColor: c.hairline, paddingBottom: insets.bottom + space.sm },
      ]}
    >
      {state.routes.map((route, index) => {
        const icon = TABS[route.name];
        if (!icon) return null;
        const { options } = descriptors[route.key]!;
        const label = options.title ?? route.name;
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
            style={styles.tab}
          >
            <View style={styles.pill}>
              {focused ? (
                <GradientFill id="tab-on" from={c.gradientFrom} to={c.gradientTo} radius={15} />
              ) : null}
              <View>
                <Icon name={icon} size={22} color={focused ? c.textOnAccent : c.textSecondary} />
              </View>
            </View>
            <Text
              style={[
                t.caption,
                { fontSize: 12, color: focused ? c.textPrimary : c.textSecondary, fontWeight: focused ? '700' : '500' },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: space.sm,
    paddingHorizontal: space.sm,
  },
  tab: {
    flex: 1,
    minHeight: MIN_TOUCH + 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pill: {
    width: 56,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
