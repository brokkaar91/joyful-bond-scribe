import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, FactCard, PrimaryButton, ScreenBackground } from '@/components';
import { leavePause } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

type Choice = 'try' | 'write' | 'open';

/**
 * B3 — Think first (v2). Before an AI app opens, one question and three
 * honest ways forward. The point is not to keep people from AI, but to give
 * their own thinking the first go. Nothing typed here is saved or sent.
 */
export default function ThinkFirstScreen() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const active = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const [choice, setChoice] = useState<Choice>('try');
  const [idea, setIdea] = useState('');

  const app = active?.appLabel ?? 'AI';

  const closeApp = useCallback(async () => {
    await resolve('let-go');
    await leavePause('home');
  }, [resolve]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void closeApp();
      return true;
    });
    return () => sub.remove();
  }, [closeApp]);

  async function go() {
    if (choice === 'try') {
      router.push('/pause/think-timer');
      return;
    }
    // Writing a first idea is thinking first; it is counted the same way.
    await resolve('opened', choice === 'write' ? { alternative: 'thought-first' } : undefined);
    await leavePause('app');
  }

  const options: { id: Choice; label: string; sub: string }[] = [
    { id: 'try', label: tr('Try it myself for 2 minutes'), sub: tr('A short timer, then decide') },
    { id: 'write', label: tr('Write my first idea, then ask'), sub: tr('Bring your own thinking to the chat') },
    { id: 'open', label: tr('I already tried — open {app}', { app }), sub: tr('No judgement. It opens right away') },
  ];
  const cta = {
    try: tr('Start 2 minutes'),
    write: tr('Now open {app}', { app }),
    open: tr('Open {app}', { app }),
  }[choice];

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.top}>
          {active ? <AppIcon packageName={active.packageName} label={app} size={32} site={active.site !== null} /> : null}
          <Text style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>
            {tr('Opening {app} · Think first', { app })}
          </Text>
        </View>

        <Text accessibilityRole="header" style={[t.display, { fontSize: 34, lineHeight: 38, color: c.textPrimary }]}>
          {tr('Can you do this without AI?')}
        </Text>
        <Text style={[t.body, { color: '#C9D0E0' }]}>
          {tr('Your own first try is what you remember later. {app} is still there after.', { app })}
        </Text>

        <View accessibilityRole="radiogroup" style={styles.options}>
          {options.map((o) => {
            const on = o.id === choice;
            return (
              <Pressable
                key={o.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={tr('{label}. {sub}', { label: o.label, sub: o.sub })}
                onPress={() => setChoice(o.id)}
                style={[
                  styles.option,
                  {
                    borderColor: on ? c.accent : 'rgba(255,255,255,0.18)',
                    backgroundColor: on ? 'rgba(255,255,255,0.08)' : 'transparent',
                  },
                ]}
              >
                <View style={[styles.radio, { borderColor: on ? c.accent : c.textSecondary }]}>
                  {on ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[t.heading, { color: c.textPrimary }]}>{o.label}</Text>
                  <Text style={[t.caption, { color: c.textSecondary }]}>{o.sub}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {choice === 'write' ? (
          <View style={styles.idea}>
            <Text nativeID="idea" style={[t.caption, { fontSize: 14, fontWeight: '600', color: c.textSecondary }]}>
              {tr('My first idea')}
            </Text>
            <TextInput
              accessibilityLabelledBy="idea"
              value={idea}
              onChangeText={setIdea}
              multiline
              placeholder={tr('What do I already know or think?')}
              placeholderTextColor={c.textMuted}
              style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder, backgroundColor: c.glass }]}
            />
            <Text style={[t.caption, { fontSize: 12, color: c.textSecondary }]}>
              {tr('Stays on your phone, and is gone when you leave. We don’t send it to {app}.', { app })}
            </Text>
          </View>
        ) : null}

        <PrimaryButton label={cta} onPress={() => void go()} />
        <Pressable accessibilityRole="button" onPress={() => void closeApp()} style={styles.close}>
          <Text style={[t.button, { color: c.textSecondary }]}>{tr('Not now — close {app}', { app })}</Text>
        </Pressable>

        {active?.fact ? <FactCard fact={active.fact} compact /> : null}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  options: { gap: space.sm },
  option: {
    minHeight: 64,
    borderRadius: 18,
    borderWidth: 1.5,
    paddingHorizontal: space.base,
    paddingVertical: space.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  idea: { gap: 6 },
  input: { minHeight: 96, borderWidth: 1, borderRadius: 16, padding: space.md, textAlignVertical: 'top' },
  close: { minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' },
});
