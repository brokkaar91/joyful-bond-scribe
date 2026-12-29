import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { BottomSheet, Icon, PrimaryButton, Toggle, thud } from '@/components';
import { tr, trCount } from '@/i18n';
import type { Plan } from '@/lib/plan';
import { durationLabel } from '@/lib/slider';
import { lockFocus, startFocus } from '@/services/focus';
import { space, useTheme } from '@/theme';
import { Thing, Turtle } from '@/turtle';

const LENGTHS = [15, 30, 60, 120] as const;

/** Everything closed for a while: how long, and whether it can be ended early. */
export default function ShieldUpSheet({ visible, onClose, packages, next, onStarted }: { visible: boolean; onClose: () => void; packages: string[]; next: { plan: Plan; when: string } | null; onStarted: () => void }) {
  const { c, t } = useTheme();
  const [minutes, setMinutes] = useState<number>(30);
  const [lock, setLock] = useState(false);
  const [busy, setBusy] = useState(false);

  async function start() {
    if (busy) return;
    setBusy(true);
    thud(true);
    const session = await startFocus(minutes, packages);
    if (lock) await lockFocus(session);
    setBusy(false);
    setLock(false);
    onClose();
    onStarted();
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} footer={<PrimaryButton label={tr('{time} in turtle mode', { time: durationLabel(minutes) })} disabled={busy} onPress={() => void start()} />}>
      <View style={styles.top}>
        <Turtle pose="guard" height={118} move="hop" />
        <Text accessibilityRole="header" style={[t.title, { textAlign: 'center', color: c.textPrimary }]}>{tr('For how long?')}</Text>
        <Text style={[t.body, { fontSize: 15, lineHeight: 21, textAlign: 'center', color: c.textSecondary }]}>{trCount(packages.length, 'Your app stays closed. Calls and chats still work.', 'All your apps stay closed. Calls and chats still work.')}</Text>
      </View>
      <View accessibilityRole="radiogroup" style={styles.lengths}>
        {LENGTHS.map((m) => {
          const on = m === minutes;
          return (
            <Pressable
              key={m}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={durationLabel(m)}
              onPress={() => setMinutes(m)}
              style={[styles.length, { backgroundColor: on ? c.skyTint : c.glass, borderColor: on ? c.sky : c.glassBorder }]}
            >
              <Text style={[t.button, { fontSize: 18, lineHeight: 24, color: c.textPrimary }]}>{durationLabel(m)}</Text>
              <View style={styles.earns}>
                <Text style={[t.caption, { color: c.textSecondary }]}>{`+${Math.min(45, m / 2) | 0}`}</Text>
                <Thing name="shell" size={17} />
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.lock, { borderColor: c.glassBorder, backgroundColor: c.glass }]}>
        <Thing name="lock" size={34} />
        <View style={{ flex: 1 }}>
          <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Put a lock on it')}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{tr('Then you can’t stop halfway. The emergency button always works.')}</Text>
        </View>
        <Toggle value={lock} label={tr('Put a lock on it')} onChange={setLock} />
      </View>
      <Pressable accessibilityRole="button" onPress={() => { onClose(); router.push(next ? '/plans' : '/plan'); }} style={({ pressed }) => [styles.plan, { opacity: pressed ? 0.6 : 1 }]}>
        <Icon name="cal" size={20} color={c.link} strokeWidth={2.2} />
        <Text style={[t.bodyMedium, { flex: 1, fontSize: 15, lineHeight: 20, color: c.link }]}>{next ? tr('Next: {plan}, {when}', { plan: next.plan.label, when: next.when }) : tr('Or at a set time, like while you study')}</Text>
        <Icon name="chev" size={16} color={c.link} strokeWidth={2.4} />
      </Pressable>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: 4 },
  lengths: { flexDirection: 'row', gap: space.sm },
  length: { flex: 1, minHeight: 68, borderRadius: 18, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  earns: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  lock: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: 20, borderWidth: 2, padding: space.md },
  plan: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
});
