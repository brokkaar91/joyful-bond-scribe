import React, { useCallback, useEffect, useRef } from 'react';
import { BackHandler, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components';
import { tr } from '@/i18n';
import { MIN_TOUCH, space, useTheme } from '@/theme';

import { SHEET } from './colors';

/**
 * A sheet over the screen it belongs to: slides up, can be dragged down by its
 * top, closes with Android's back. Part of the screen, not a Modal, so that the
 * paywall and other screens open over it and it is still there afterwards.
 */
export default function Sheet({
  title,
  subtitle,
  leading,
  onClose,
  onBack,
  tall = false,
  bottom = 0,
  children,
}: {
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  onClose: () => void;
  /** One sheet back instead of closing; Android's back does the same. */
  onBack?: () => void;
  /** Nearly the whole screen, so a keyboard only covers the end of a list. */
  tall?: boolean;
  /** Room for the tab bar, which lies over the sheet. */
  bottom?: number;
  children: React.ReactNode;
}) {
  const { c, t, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const max = height - insets.top - 32;
  const y = useSharedValue(reducedMotion ? 0 : height);

  const latest = useRef({ onClose, onBack });
  latest.current = { onClose, onBack };
  const closed = useCallback(() => latest.current.onClose(), []);
  const leave = useCallback(() => {
    if (reducedMotion) return closed();
    y.value = withTiming(height, { duration: 180, easing: Easing.in(Easing.quad) }, () => runOnJS(closed)());
  }, [closed, height, reducedMotion, y]);

  useEffect(() => {
    y.value = withTiming(0, { duration: reducedMotion ? 0 : 240, easing: Easing.out(Easing.cubic) });
  }, [reducedMotion, y]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (latest.current.onBack) latest.current.onBack();
        else leave();
        return true;
      });
      return () => sub.remove();
    }, [leave]),
  );

  const drag = useRef({ leave });
  drag.current = { leave };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && g.dy > Math.abs(g.dx),
      onPanResponderMove: (_, g) => {
        y.value = Math.max(0, g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.8) drag.current.leave();
        else y.value = withTiming(0, { duration: 160 });
      },
      onPanResponderTerminate: () => {
        y.value = withTiming(0, { duration: 160 });
      },
    }),
  ).current;

  const moving = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, y.value / height) }));

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, shade]}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={leave} style={styles.shade} />
      </Animated.View>
      <Animated.View style={[styles.sheet, { maxHeight: max }, tall && { height: max }, moving]}>
        <View {...pan.panHandlers} style={styles.top}>
          <View style={styles.handle} />
          <View style={styles.head}>
            {onBack ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Back')} onPress={onBack} style={[styles.icon, { marginLeft: -14 }]}>
                <Icon name="back" size={24} color={c.textPrimary} />
              </Pressable>
            ) : null}
            {leading}
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" numberOfLines={2} style={[t.title, { color: c.textPrimary }]}>{title}</Text>
              {subtitle ? <Text style={[t.body, { fontSize: 15, lineHeight: 20, color: c.textSecondary }]}>{subtitle}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={leave} style={[styles.icon, { marginRight: -10 }]}>
              <Icon name="close" size={24} color={c.textPrimary} />
            </Pressable>
          </View>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          bounces={false}
          style={{ flexGrow: tall ? 1 : 0 }}
          contentContainerStyle={{ gap: space.md, paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: insets.bottom + bottom + space.lg }}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { flex: 1, backgroundColor: 'rgba(3,5,10,0.62)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: SHEET,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
  },
  top: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  handle: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginTop: 10, marginBottom: 6, backgroundColor: 'rgba(255,255,255,0.28)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  icon: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
