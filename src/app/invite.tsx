import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';

import { GlassCard, Icon, PrimaryButton, SettingsScreen, type IconName } from '@/components';
import { INVITE_ACTIVE_DAYS, INVITE_MAX, INVITE_TIERS, tierState, type InviteReward, type TierState } from '@/lib/invites';
import { cachedInviteStatus, fetchInviteStatus, type InviteStatus } from '@/services/invites';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

/** What a reward is called, big on its card. */
export function rewardName(reward: InviteReward): string {
  return reward === 'month' ? tr('1 month') : reward === 'year' ? tr('1 year') : tr('For life');
}

const DEMO: InviteStatus = { code: 'demo', link: 'https://getscreenlimit.com/i/AbCdEfGhIjKlMnOpQrStUv', count: 2, checkedAt: 0 };

/**
 * L3 (Geoff, 2026-10-03): invite friends, collect three rewards. 3 friends =
 * a month of Premium, 5 = a year, 10 = for life. Friends never pay; they count
 * after setting ScreenLimit up and using it on 3 days.
 */
export default function InviteScreen() {
  const { c, t } = useTheme();
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const [status, setStatus] = useState<InviteStatus | null>(demo ? DEMO : null);
  const [state, setState] = useState<'loading' | 'ready' | 'off'>(demo ? 'ready' : 'loading');
  const [copied, setCopied] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (demo) return;
      let live = true;
      void cachedInviteStatus().then((cached) => {
        if (live && cached) {
          setStatus(cached);
          setState('ready');
        }
      });
      void fetchInviteStatus().then((fresh) => {
        if (!live) return;
        if (fresh) {
          setStatus(fresh);
          setState('ready');
        } else setState((s) => (s === 'loading' ? 'off' : s));
      });
      return () => {
        live = false;
      };
    }, [demo]),
  );

  const count = status?.count ?? 0;

  async function copy() {
    if (!status) return;
    await Clipboard.setStringAsync(status.link);
    setCopied(true);
  }

  function share() {
    if (!status) return;
    void Share.share({
      message: tr('I use ScreenLimit to spend less time on my phone. Try it, it’s free: {link}', { link: status.link }),
    });
  }

  return (
    <SettingsScreen help="invite" backLabel={tr('Back')} title={tr('Three rewards to unlock')} subtitle={tr('Invite friends and collect them one by one.')}>
      <View style={styles.cards}>
        {INVITE_TIERS.map((tier) => (
          <RewardCard key={tier.friends} friends={tier.friends} reward={tier.reward} state={tierState(tier.friends, count)} count={count} />
        ))}
      </View>

      <View accessible accessibilityLabel={trCount(count, '{n} friend joined', '{n} friends joined')} style={styles.dotsWrap}>
        <View style={styles.dots}>
          {Array.from({ length: INVITE_MAX }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < count ? c.accent : 'rgba(255,255,255,0.15)' }]} />
          ))}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>{trCount(count, '{n} friend joined', '{n} friends joined')}</Text>
      </View>

      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.textMuted }]}>{tr('How it works')}</Text>
        {[
          tr('Share your link with a friend.'),
          tr('They install ScreenLimit and set it up. They don’t pay anything.'),
          tr('After {n} days of using it, they count for you.', { n: INVITE_ACTIVE_DAYS }),
        ].map((step, i) => (
          <View key={step} style={styles.step}>
            <View style={[styles.num, { borderColor: c.accentBorder }]}>
              <Text style={[t.button, { fontSize: 13, color: c.accent }]}>{i + 1}</Text>
            </View>
            <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{step}</Text>
          </View>
        ))}
      </GlassCard>

      {state === 'loading' ? <ActivityIndicator color={c.accent} /> : null}
      {state === 'off' ? (
        <Text style={[t.body, { fontSize: 15, color: c.textSecondary }]}>
          {tr('Invites can’t be reached right now. Check your connection and try again later.')}
        </Text>
      ) : null}

      {status ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copied ? tr('Copied') : tr('Copy your invite link')}
            onPress={() => void copy()}
            style={[styles.link, { borderColor: c.glassBorder }]}
          >
            <Icon name="globe" size={18} color={c.violetText} />
            <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textPrimary }]}>
              {status.link.replace('https://', '')}
            </Text>
            <Text style={[t.button, { fontSize: 13, color: c.accent }]}>{copied ? tr('Copied') : tr('Copy')}</Text>
          </Pressable>
          <PrimaryButton label={tr('Share my invite')} onPress={share} />
        </>
      ) : null}

      <Text style={[t.caption, { textAlign: 'center', color: c.textMuted }]}>
        {tr('We never see who your friends are, only that one joined. No screen time or apps are shared.')}
      </Text>
    </SettingsScreen>
  );
}

function RewardCard({ friends, reward, state, count }: { friends: number; reward: InviteReward; state: TierState; count: number }) {
  const { c, t } = useTheme();
  const look: Record<TierState, { bg: string; border: string; text: string; icon: IconName }> = {
    done: { bg: c.accentTint, border: c.accentBorder, text: c.accent, icon: 'check' },
    next: { bg: 'rgba(167,139,250,0.20)', border: '#A78BFA', text: '#E9D5FF', icon: 'gift' },
    later: { bg: c.glass, border: c.glassBorder, text: c.textMuted, icon: reward === 'life' ? 'star' : 'gift' },
  };
  const l = look[state];
  const badge = state === 'done' ? tr('Unlocked') : tr('{n} to go', { n: friends - count });
  return (
    <View
      accessible
      accessibilityLabel={tr('{reward} of Premium at {n} friends: {state}', { reward: rewardName(reward), n: friends, state: badge })}
      style={[styles.reward, { backgroundColor: l.bg, borderColor: l.border }, state === 'next' && styles.rewardNext]}
    >
      <View style={styles.rewardIcon}>
        <Icon name={l.icon} size={20} color={l.text} strokeWidth={2.2} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[t.display, { fontSize: 18, lineHeight: 22, textAlign: 'center', color: c.textPrimary }]}>{rewardName(reward)}</Text>
      <Text style={[t.caption, { fontSize: 11, textAlign: 'center', color: c.textSecondary }]}>{tr('at {n} friends', { n: friends })}</Text>
      <Text style={[t.caption, { fontSize: 11, fontWeight: '800', textAlign: 'center', color: l.text }]}>{badge}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: space.sm, paddingVertical: space.sm },
  reward: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6, borderRadius: 18, borderWidth: 1.5, paddingVertical: space.md, paddingHorizontal: 4 },
  rewardNext: { transform: [{ scale: 1.05 }] },
  rewardIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  dotsWrap: { alignItems: 'center', gap: space.sm },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  card: { gap: space.md, borderRadius: 22 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.base, borderRadius: 16, borderWidth: 1, borderStyle: 'dashed' },
});
