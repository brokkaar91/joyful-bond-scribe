import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';

import { GlassCard, Icon, PrimaryButton, SettingsScreen } from '@/components';
import { INVITE_ACTIVE_DAYS, INVITE_MAX, INVITE_TIERS, tierState, type InviteReward, type TierState } from '@/lib/invites';
import { cachedInviteStatus, fetchInviteStatus, type InviteStatus } from '@/services/invites';
import { space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';
import { Thing, type ThingName } from '@/turtle';

/** What a reward is called, big on its card. */
export function rewardName(reward: InviteReward): string {
  return reward === 'month' ? tr('1 month') : reward === 'year' ? tr('1 year') : tr('For life');
}

const DEMO: InviteStatus = { code: 'demo', link: 'https://getscreenlimit.com/i/AbCdEfGhIjKlMnOpQrStUv', count: 2, checkedAt: 0 };

/**
 * L3 (Geoff, 2026-10-03): invite friends, collect three rewards. 3 friends =
 * a month of Premium, 5 = a year, 10 = for life. Friends never pay; they count
 * after setting Turtle Mode up and using it on 3 days.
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
      message: tr('My turtle guards my apps, and I win back hours of my week. Try it, it’s free: {link}', { link: status.link }),
    });
  }

  return (
    <SettingsScreen title={tr('Three prizes to unlock')} subtitle={tr('Invite friends and collect them one by one.')}>
      <View style={styles.cards}>
        {INVITE_TIERS.map((tier) => (
          <RewardCard key={tier.friends} friends={tier.friends} reward={tier.reward} state={tierState(tier.friends, count)} count={count} />
        ))}
      </View>

      <View accessible accessibilityLabel={trCount(count, '{n} friend joined', '{n} friends joined')} style={styles.dotsWrap}>
        <View style={styles.dots}>
          {Array.from({ length: INVITE_MAX }, (_, i) => (
            <View key={i} style={[styles.dot, { backgroundColor: i < count ? c.bar : c.track }]} />
          ))}
        </View>
        <Text style={[t.caption, { color: c.textSecondary }]}>{trCount(count, '{n} friend joined', '{n} friends joined')}</Text>
      </View>

      <GlassCard style={styles.card}>
        <Text style={[t.heading, { color: c.textPrimary }]}>{tr('How it works')}</Text>
        {[
          tr('Share your link with a friend.'),
          tr('They install Turtle Mode and set it up. They don’t pay anything.'),
          tr('After {n} days of using it, they count for you.', { n: INVITE_ACTIVE_DAYS }),
        ].map((step, i) => (
          <View key={step} style={styles.step}>
            <View style={[styles.num, { backgroundColor: c.lime, borderColor: c.ink }]}>
              <Text style={[t.button, { fontSize: 15, lineHeight: 20, color: c.textOnAccent }]}>{i + 1}</Text>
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
            <Icon name="globe" size={20} color={c.link} strokeWidth={2.2} />
            <Text numberOfLines={1} style={[t.bodyMedium, { flex: 1, color: c.textPrimary }]}>
              {status.link.replace('https://', '')}
            </Text>
            <Text style={[t.button, { fontSize: 15, color: c.link }]}>{copied ? tr('Copied') : tr('Copy')}</Text>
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
  const look: Record<TierState, { bg: string; border: string; text: string; thing: ThingName }> = {
    done: { bg: c.accentTint, border: c.accentBorder, text: c.link, thing: 'check' },
    next: { bg: c.goldTint, border: c.goldBorder, text: c.goldText, thing: 'gift' },
    later: { bg: c.glass, border: c.glassBorder, text: c.textMuted, thing: reward === 'life' ? 'crown' : 'gift' },
  };
  const l = look[state];
  const badge = state === 'done' ? tr('Unlocked') : tr('{n} to go', { n: friends - count });
  return (
    <View
      accessible
      accessibilityLabel={tr('{reward} of Premium at {n} friends: {state}', { reward: rewardName(reward), n: friends, state: badge })}
      style={[styles.reward, { backgroundColor: l.bg, borderColor: l.border }, state === 'next' && styles.rewardNext]}
    >
      <Thing name={l.thing} size={46} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[t.display, { fontSize: 18, lineHeight: 22, textAlign: 'center', color: c.textPrimary }]}>{rewardName(reward)}</Text>
      <Text style={[t.caption, { fontSize: 13, textAlign: 'center', color: c.textSecondary }]}>{tr('at {n} friends', { n: friends })}</Text>
      <Text style={[t.caption, { fontSize: 13, textAlign: 'center', color: l.text }]}>{badge}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: space.sm, paddingVertical: space.sm },
  reward: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6, borderRadius: 22, borderWidth: 2, borderBottomWidth: 5, paddingVertical: space.md, paddingHorizontal: 4 },
  rewardNext: { transform: [{ scale: 1.05 }] },
  dotsWrap: { alignItems: 'center', gap: space.sm },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 16, height: 16, borderRadius: 8 },
  card: { gap: space.md },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  num: { width: 30, height: 30, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingHorizontal: space.base, borderRadius: 18, borderWidth: 2, borderStyle: 'dashed' },
});
