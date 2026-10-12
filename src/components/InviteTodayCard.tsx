import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

import { nextTier, type InviteReward } from '@/lib/invites';
import { cachedInviteStatus, fetchInviteStatus, type InviteStatus } from '@/services/invites';
import { space, useTheme } from '@/theme';
import { tr } from '@/i18n';

import Icon from './Icon';

/** How often Today asks the server for a new count. */
const FRESH_MS = 6 * 60 * 60 * 1000;

function rewardLine(reward: InviteReward): string {
  return reward === 'month' ? tr('1 month of Premium') : reward === 'year' ? tr('1 year of Premium') : tr('Premium for life');
}

/**
 * L3T: the next invite reward on Today. Only shown once the server has
 * answered at least once (so never when invites are off), and gone after the
 * last reward.
 */
export default function InviteTodayCard() {
  const { c, t } = useTheme();
  const [status, setStatus] = useState<InviteStatus | null>(null);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      void cachedInviteStatus().then((cached) => {
        if (!live) return;
        setStatus(cached);
        if (!cached || Date.now() - cached.checkedAt > FRESH_MS) {
          void fetchInviteStatus().then((fresh) => live && fresh && setStatus(fresh));
        }
      });
      return () => {
        live = false;
      };
    }, []),
  );

  const next = status ? nextTier(status.count) : null;
  if (!status || !next) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr('Invite friends. Next reward: {reward}, {n} to go', { reward: rewardLine(next.reward), n: next.toGo })}
      onPress={() => router.push('/invite')}
      style={({ pressed }) => [styles.card, { opacity: pressed ? 0.9 : 1 }]}
    >
      <View style={styles.icon}>
        <Icon name="gift" size={22} color="#E9D5FF" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[t.label, { color: '#E9D5FF' }]}>{tr('Next reward · {n} to go', { n: next.toGo })}</Text>
        <Text style={[t.display, { fontSize: 20, lineHeight: 24, color: c.textPrimary }]}>{rewardLine(next.reward)}</Text>
      </View>
      <Icon name="chev" size={18} color={c.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.base,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.5)',
    backgroundColor: 'rgba(167,139,250,0.16)',
  },
  icon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
});
