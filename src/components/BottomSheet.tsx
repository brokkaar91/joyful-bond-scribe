import React, { useEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '@/i18n';
import { space, useTheme } from '@/theme';

import useCloseWhenLeft from './useCloseWhenLeft';

/** How far the sheet still has to rise when the screen behind it goes dark. */
const RISE = 420;

/**
 * A question over the screen it belongs to: comes up from below, and goes away
 * with Android's back or a tap beside it. `footer` always stays in view, so a
 * choice is never hidden under a long text.
 */
export default function BottomSheet({
  visible,
  onClose,
  onLeave = onClose,
  footer,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** The screen under it went away while the question was open: not an answer. */
  onLeave?: () => void;
  /** Undefined where the choices themselves are the buttons. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { c, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  useCloseWhenLeft(onLeave);
  useEffect(() => {
    if (!visible || reducedMotion) {
      y.value = 0;
      return;
    }
    y.value = RISE;
    y.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });
  }, [visible, reducedMotion, y]);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim} accessibilityViewIsModal>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Close')} onPress={onClose} style={StyleSheet.absoluteFill} />
        <Animated.View style={[styles.sheet, { backgroundColor: c.sheet, borderColor: c.glassBorder, paddingBottom: insets.bottom + space.lg }, rise]}>
          <View style={styles.grip} />
          <ScrollView bounces={false} style={styles.scroll} contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
          {footer}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(3,5,10,0.62)' },
  sheet: { maxHeight: '92%', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderBottomWidth: 0, paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
  grip: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.25)', marginBottom: space.xs },
  scroll: { flexGrow: 0 },
  content: { gap: space.md, paddingBottom: space.md },
});
