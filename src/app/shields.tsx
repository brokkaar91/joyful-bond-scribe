import React from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, ListRow, SettingsScreen } from '@/components';
import { PREMIUM_PREVIEW } from '@/config/billing';
import { DEMOS, demoName } from '@/deal/demo';
import { tr } from '@/i18n';
import { space } from '@/theme';

/** Only in the test app: every shield of the agreement, one tap away. Nothing is counted or closed. */
export default function Shields() {
  return (
    <SettingsScreen title={tr('Every shield')} subtitle={tr('Tap one to see it. Nothing is counted.')}>
      {PREMIUM_PREVIEW || __DEV__ ? (
        <GlassCard padded={false} style={styles.card}>
          {DEMOS.map(({ key }, i) => (
            <ListRow key={key} first={i === 0} title={demoName(key)} onPress={() => router.push({ pathname: '/pause/deal', params: { demo: key } })} />
          ))}
        </GlassCard>
      ) : null}
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({ card: { paddingHorizontal: space.base, borderRadius: 24 } });
