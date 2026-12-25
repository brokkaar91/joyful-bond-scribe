import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import {
  AppIcon,
  ClosedShield,
  GlassButton,
  Icon,
  KeyToFriend,
  PauseLayout,
  PrimaryButton,
  TalkSheet,
  TextButton,
  guardDate,
  useIntro,
} from '@/components';
import { tr } from '@/i18n';
import type { SiteCategory } from '@/lib/siteCategories';
import { settle } from '@/lib/siteGuard';
import { leavePause, leavePauseTo } from '@/services/foregroundWatcher';
import { useSiteGuard } from '@/store/siteGuard';
import { space, useTheme } from '@/theme';

/**
 * A gambling or adult site in the browser (Geoff, 2026-10-04: PK5). The same
 * screen as every pause (2026-12-25, `PauseLayout`), but shut: the user
 * switched these off on purpose. The ways out are the friend's key, switching
 * off (24 hours while locked), or, when not locked, the switch in Site block.
 * Someone to talk to is always here. The top row says "Site block", never what
 * kind of site it was: somebody may be looking along.
 */
export default function SiteBlockedScreen() {
  const { c, t } = useTheme();
  const params = useLocalSearchParams<{ package?: string; category?: string; demo?: string }>();
  const category: SiteCategory = params.category === 'adult' ? 'adult' : 'gambling';
  const stored = useSiteGuard((s) => s.guard);
  const loaded = useSiteGuard((s) => s.loaded);
  const [talk, setTalk] = useState(false);
  useEffect(() => {
    if (!loaded) void useSiteGuard.getState().load();
  }, [loaded]);
  const guard = settle(stored, Date.now());
  const lock = guard.lock;
  const friend = guard.key?.friend ?? null;
  // When a friend holds the key, a small key flies to them from the shield, so
  // you see who has it (BS7).
  const play = useIntro();

  const leave = useCallback(async () => {
    if (params.demo) {
      router.back();
      return;
    }
    await leavePause('home');
  }, [params.demo]);

  // Back means "leave this site", never "open it".
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void leave();
      return true;
    });
    return () => sub.remove();
  }, [leave]);

  const what = category === 'adult' ? tr('adult sites') : tr('gambling sites');
  const sub = lock
    ? lock.until
      ? friend
        ? tr('Locked until {date}. {name} has your key, and knows what it is for.', { date: guardDate(lock.until), name: friend })
        : tr('You locked {what} until {date}.', { what, date: guardDate(lock.until) })
      : friend
        ? tr('Locked for good. {name} has your key, and knows what it is for.', { name: friend })
        : tr('You locked {what} for good.', { what })
    : tr('You blocked {what}. This one stays closed while the switch is on.', { what });

  return (
    <>
      <PauseLayout
        icon={<AppIcon packageName={params.package ?? ''} label="" size={40} site />}
        name={tr('Site block')}
        feature={tr('Closed')}
        preview={!!params.demo}
        title={tr('Not this site')}
        sub={sub}
        shield={
          <ClosedShield
            play={play}
            packageName={params.package ?? ''}
            label=""
            site
            caption={tr('Closed')}
            beside={lock && friend ? <KeyToFriend play={play} name={friend} /> : null}
          >
            {(size) => <Icon name="lock" size={size * 0.36} color="#F1EDFF" strokeWidth={2.4} />}
          </ClosedShield>
        }
        actions={
          <>
            <PrimaryButton label={tr('Leave this site')} onPress={() => void leave()} />
            {lock && friend ? <GlassButton label={tr('Ask {name} for the key', { name: friend })} onPress={() => router.push('/pause/site-key')} /> : null}
            {!lock ? (
              <TextButton label={tr('Change this in Site block')} onPress={() => (params.demo ? router.back() : leavePauseTo('/blocks?tab=websites'))} />
            ) : !friend ? (
              <TextButton label={tr('Switch off · takes 24 hours')} onPress={() => router.push('/pause/site-key')} />
            ) : null}
          </>
        }
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setTalk(true)}
          style={({ pressed }) => [styles.talk, { borderColor: c.glassBorder, backgroundColor: c.glass, opacity: pressed ? 0.85 : 1 }]}
        >
          <View style={[styles.tile, { backgroundColor: 'rgba(52,211,153,0.16)' }]}>
            <Icon name="msg" size={20} color={c.accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[t.bodyMedium, { color: c.textPrimary }]}>{tr('Talk to someone')}</Text>
            <Text style={[t.caption, { color: c.textMuted }]}>{tr('Free and anonymous, by chat or phone')}</Text>
          </View>
          <Icon name="chev" size={16} color={c.textMuted} />
        </Pressable>
      </PauseLayout>
      <TalkSheet visible={talk} onClose={() => setTalk(false)} category={category} />
    </>
  );
}

const styles = StyleSheet.create({
  talk: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, padding: space.md, borderRadius: 22, borderWidth: 1 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
});
