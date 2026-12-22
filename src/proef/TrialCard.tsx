import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { GlassButton, GlassCard, Segmented } from '@/components';
import { tr } from '@/i18n';
import { tryAsFree } from '@/store/premium';
import { firstRunRoute, useTrial } from '@/store/trial';
import { space, useTheme } from '@/theme';

/** The card "Trial" on top of Settings, in both versions: everything to try the trial app with. */
export default function TrialCard({ onLeave, onSuggestion }: { onLeave?: () => void; onSuggestion?: () => void }) {
  const { c, t } = useTheme();
  const version = useTrial((s) => s.version) ?? 'simple';
  const asFree = useTrial((s) => s.asFree);

  function go(to: 'home' | 'start') {
    onLeave?.();
    if (router.canDismiss()) router.dismissAll();
    router.replace(to === 'home' ? '/(tabs)/today' : firstRunRoute());
  }

  return (
    <GlassCard style={[styles.card, { borderColor: c.accentBorder }]}>
      <Text accessibilityRole="header" style={[t.heading, { fontSize: 18, color: c.textPrimary }]}>{tr('Trial')}</Text>
      <Segmented
        options={[
          { value: 'simple', label: tr('Simple') },
          { value: 'rules', label: tr('Rules') },
        ]}
        value={version}
        onChange={(v) => {
          if (v === version) return;
          void useTrial.getState().setVersion(v).then(() => go('home'));
        }}
      />
      <Segmented
        options={[
          { value: 'open', label: tr('Everything open') },
          { value: 'free', label: tr('As free customer') },
        ]}
        value={asFree ? 'free' : 'open'}
        onChange={(v) => void tryAsFree(v === 'free')}
      />
      <View style={styles.buttons}>
        <GlassButton label={tr('Play the first minute again')} onPress={() => go('start')} />
        {onSuggestion ? <GlassButton label={tr('Show a suggestion')} onPress={onSuggestion} /> : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, borderRadius: 24, padding: space.base },
  buttons: { gap: space.sm },
});
