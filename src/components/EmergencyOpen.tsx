import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { EMERGENCY_OPEN_MIN } from '@/lib/emergency';
import { emergencyAvailable } from '@/services/emergency';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import BottomSheet from './BottomSheet';
import { GlassButton, HoldButton } from './Buttons';
import Icon from './Icon';

/**
 * The emergency open, top right on every pause (Geoff, 2026-12-25): once a
 * day, for all apps together. Holding opens the app right away for ten minutes.
 * Used up, the button stays where it is and says when it is back. Not on
 * gambling and adult sites: nothing there is an emergency.
 */
export default function EmergencyOpen({
  label,
  preview = false,
  startOpen = false,
  onConfirm,
}: {
  label: string;
  preview?: boolean;
  startOpen?: boolean;
  onConfirm: () => void;
}) {
  const { c, t } = useTheme();
  const [asking, setAsking] = useState(startOpen);
  const [left, setLeft] = useState<boolean | null>(preview ? true : null);
  useEffect(() => {
    if (!preview) void emergencyAvailable().then(setLeft, () => setLeft(false));
  }, [preview]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr('Emergency open')}
        hitSlop={6}
        onPress={() => setAsking(true)}
        style={({ pressed }) => [styles.chip, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: left === false ? 0.5 : pressed ? 0.8 : 1 }]}
      >
        <Icon name="alert" size={16} color={c.amber} strokeWidth={2.4} />
        <Text style={[t.caption, { color: c.textPrimary }]}>{tr('Emergency')}</Text>
      </Pressable>
      <BottomSheet
        visible={asking}
        onClose={() => setAsking(false)}
        footer={
          <>
            {left ? (
              <HoldButton
                label={tr('Hold to open {label} now', { label })}
                seconds={3}
                onConfirm={() => {
                  setAsking(false);
                  onConfirm();
                }}
              />
            ) : null}
            <GlassButton label={left === false ? tr('Close') : tr('Never mind')} onPress={() => setAsking(false)} />
          </>
        }
      >
        <Text accessibilityRole="header" style={[t.heading, { fontSize: 22, lineHeight: 29, color: c.textPrimary }]}>
          {tr('Emergency open')}
        </Text>
        <Text style={[t.body, { fontSize: 15, lineHeight: 22, color: c.textSecondary }]}>
          {left === false
            ? tr('You’ve already used it today. Tomorrow it’s back.')
            : tr('For a real need that can’t wait: a ticket, a code, a message about something urgent. {label} opens right away for {open} minutes, without a wait.', {
                label,
                open: EMERGENCY_OPEN_MIN,
              })}
        </Text>
        {left ? <Text style={[t.caption, { color: c.textSecondary }]}>{tr('You have this once a day, for all your apps together.')}</Text> : null}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 38, paddingHorizontal: space.md, borderRadius: 19, borderWidth: 2 },
});
