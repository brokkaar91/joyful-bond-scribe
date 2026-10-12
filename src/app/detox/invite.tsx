import React, { useRef, useState } from 'react';
import { Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';

import { DetoxShareCard, GlassButton, GlassCard, PrimaryButton, SettingsScreen, TextButton, shareCard } from '@/components';
import { LEAGUE_MAX } from '@/lib/detox';
import { useDetox } from '@/store/detox';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';

/**
 * DT3 — Invite your people (2–6). A personal message with the link
 * getscreenlimit.com/d/<code>, through Android's share menu: nothing is ever
 * sent by itself. A picture of the league can be shared too.
 */
export default function InviteToLeague() {
  const { c, t } = useTheme();
  const league = useDetox((s) => s.league);
  const card = useRef<View>(null);
  const [message, setMessage] = useState(tr('Join my detox league? We each cut down on our own goal. No one sees minutes or apps.'));
  const [copied, setCopied] = useState(false);

  if (!league) return null;
  const me = league.members.find((m) => m.id === league.you);
  const text = `${message.trim()}\n${league.link}`;
  const open = Math.max(0, LEAGUE_MAX - league.members.length);

  return (
    <SettingsScreen backLabel={tr('Back')} title={tr('Invite your people')} subtitle={tr('Two to six friends. Each of you on your own goal.')}>
      <GlassCard style={styles.card}>
        <Text style={[t.label, { color: c.accent }]}>{league.name}</Text>
        <View style={styles.seats}>
          {league.members.map((m) => (
            <View key={m.id} style={[styles.seat, { backgroundColor: c.accentTint, borderColor: c.accentBorder }]}>
              <Text numberOfLines={1} style={[t.caption, { fontWeight: '700', color: c.textPrimary }]}>{m.name}</Text>
            </View>
          ))}
          {Array.from({ length: open }, (_, i) => (
            <View key={`open${i}`} style={[styles.seat, { borderColor: c.glassBorder, borderStyle: 'dashed' }]}>
              <Text style={[t.caption, { color: c.textMuted }]}>{tr('open')}</Text>
            </View>
          ))}
        </View>
      </GlassCard>

      <View style={{ gap: 6 }}>
        <Text style={[t.caption, { fontWeight: '600', color: c.textSecondary }]}>{tr('Your message')}</Text>
        <TextInput
          accessibilityLabel={tr('Your message')}
          value={message}
          onChangeText={(v) => setMessage(v.slice(0, 200))}
          multiline
          style={[t.body, styles.input, { color: c.textPrimary, borderColor: c.glassBorder }]}
        />
        <Text style={[t.caption, { color: c.textMuted }]}>{league.link}</Text>
      </View>

      <PrimaryButton label={tr('Share invite')} onPress={() => void Share.share({ message: text }).catch(() => undefined)} />
      <GlassButton label={tr('Share a picture of your league')} onPress={() => void shareCard(card, text, tr('Invite your people'))} />
      <GlassButton
        label={copied ? tr('Copied') : tr('Copy link')}
        onPress={() => {
          void Clipboard.setStringAsync(league.link).then(() => setCopied(true));
        }}
      />
      <TextButton label={tr('Later')} onPress={() => router.replace('/detox')} />

      {/* Drawn off screen, only to be captured as the shared picture. */}
      <View style={styles.offscreen} pointerEvents="none">
        <View ref={card} collapsable={false}>
          <DetoxShareCard range={tr('Detox Together')}>
            <Text style={[t.display, { fontSize: 34, lineHeight: 40, color: '#FFFFFF' }]}>{league.name}</Text>
            <Text style={[t.body, { color: '#C9D0E0' }]}>
              {tr('{name} invites you to cut down together. Each on your own goal; no one sees minutes or apps.', { name: me?.name ?? '' })}
            </Text>
            <Text style={[t.heading, { color: '#6EE7B7' }]}>{league.link.replace(/^https?:\/\//, '')}</Text>
          </DetoxShareCard>
        </View>
      </View>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  seats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  seat: { minWidth: 88, minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: MIN_TOUCH * 2, borderWidth: 1, borderRadius: 14, padding: space.md, textAlignVertical: 'top' },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});
