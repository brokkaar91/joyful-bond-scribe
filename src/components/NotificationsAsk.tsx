import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MIN_TOUCH, space, useTheme } from '@/theme';
import { Thing } from '@/turtle';

import Icon from './Icon';

/**
 * Notifications, asked where one would just have helped
 * (src/lib/askNotifications.ts): one line of why and one button, and that button
 * brings up Android's own small question. A yes says what they get from now on;
 * a no is a no, and `onNo` puts back what stood here before.
 */
export default function NotificationsAsk({
  title,
  why,
  yes,
  thanks,
  ask,
  onNo,
}: {
  title: string;
  why: string;
  /** The word on the button. */
  yes: string;
  /** In its place once they are on. */
  thanks: string;
  /** Shows Android's question; true when they are on after it. */
  ask: () => Promise<boolean>;
  onNo?: () => void;
}) {
  const { c, t } = useTheme();
  const [state, setState] = useState<'open' | 'asking' | 'on' | 'no'>('open');

  async function answer() {
    if (state !== 'open') return;
    setState('asking');
    const on = await ask().catch(() => false);
    setState(on ? 'on' : 'no');
    if (!on) onNo?.();
  }

  if (state === 'no') return null;
  const on = state === 'on';
  return (
    <View accessibilityLiveRegion="polite" style={[styles.card, { backgroundColor: on ? c.accentTint : c.glass, borderColor: on ? c.accentBorder : c.glassBorder }]}>
      {on ? <Icon name="check" size={24} color={c.link} strokeWidth={3} /> : <Thing name="bell" size={36} />}
      <View style={styles.words}>
        <Text style={[t.bodyMedium, { fontSize: 16, lineHeight: 22, color: c.textPrimary }]}>{on ? thanks : title}</Text>
        {on ? null : <Text style={[t.body, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{why}</Text>}
      </View>
      {on ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={yes}
          disabled={state === 'asking'}
          onPress={() => void answer()}
          style={({ pressed }) => [styles.yes, { backgroundColor: c.lime, borderColor: c.ink, opacity: pressed || state === 'asking' ? 0.6 : 1 }]}
        >
          <Text style={[t.button, { fontSize: 15, lineHeight: 20, color: c.textOnAccent }]}>{yes}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 2, borderRadius: 22, paddingHorizontal: space.md, paddingVertical: space.md },
  words: { flex: 1, gap: 2 },
  yes: { minHeight: MIN_TOUCH, borderRadius: 16, borderWidth: 2, borderBottomWidth: 4, paddingHorizontal: 14, justifyContent: 'center' },
});
