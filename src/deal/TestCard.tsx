import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { router } from 'expo-router';

import { GlassCard, ListRow } from '@/components';
import { useExample } from '@/game/example';
import { tr } from '@/i18n';
import { startDayOver } from '@/services/deal';
import { setTryFree, usePremium } from '@/store/premium';
import { space } from '@/theme';



/**
 * Only in the test app, never in a store file (scripts/check-premium-flag.py):
 * the free version, and what would otherwise mean waiting for tomorrow, for
 * half past ten or for weeks.
 */
export default function TestCard() {
  const entitled = usePremium((s) => s.entitled);
  const [fresh, setFresh] = useState(false);
  const example = useExample();
  return (
    <GlassCard padded={false} style={styles.card}>
      <ListRow first icon="shield" title={tr('Test: see every shield')} detail={tr('Without waiting until it is late')} onPress={() => router.push('/shields')} />
      <ListRow
        icon="cal"
        title={tr('Test: a new day')}
        detail={fresh ? tr('Done: all your minutes are back') : tr('Your minutes and the emergency button are back')}
        onPress={() => void startDayOver().then(() => setFresh(true))}
      />
      <ListRow
        icon="bars"
        title={tr('Test: five weeks later')}
        detail={example.on ? tr('On: look at Today and Insights. Nothing is saved') : tr('See your month in shields and the question of Sunday')}
        toggle={{ value: example.on, onChange: example.turn }}
      />
      <ListRow
        icon="gear"
        title={tr('Test: free version')}
        detail={entitled ? tr('Off: you see Premium') : tr('On: you see the app as a free customer')}
        toggle={{ value: !entitled, onChange: (v) => void setTryFree(v) }}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({ card: { paddingHorizontal: space.base, borderRadius: 24 } });
