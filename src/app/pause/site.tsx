import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, BreathingTurtle, EmergencyOpen, PauseLayout, PrimaryButton, ScreenBackground, TextButton } from '@/components';
import WalkedAway from '@/game/WalkedAway';
import { SHELLS } from '@/game/rules';
import { useGame } from '@/game/store';
import { GRACE_WINDOW_MIN } from '@/config/constants';
import { leavePause, openInEmergency } from '@/services/foregroundWatcher';
import { usePause } from '@/store/pause';
import { tr } from '@/i18n';

const DEMO = { packageName: 'com.android.chrome', appLabel: 'reddit.com', shape: { loops: 1 }, id: 0 };

/**
 * A website on the user's own list (Settings → Websites): the same shield as
 * for an app. "Open anyway" gives ten minutes,
 * and that counts for this site only, not for the rest of the browser.
 */
export default function SiteShield() {
  const demo = useLocalSearchParams<{ demo?: string }>().demo === '1';
  const stored = usePause((s) => s.active);
  const resolve = usePause((s) => s.resolve);
  const active = demo ? DEMO : stored;
  const [waited, setWaited] = useState(false);
  const [away, setAway] = useState(false);

  const close = useCallback(async () => {
    if (demo) return router.back();
    await resolve('let-go');
    await leavePause('home');
  }, [demo, resolve]);
  // Back never opens the site: it does the same as closing it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  if (away) return <WalkedAway instead={null} earns={(useGame.getState().today?.walked ?? 0) < SHELLS.mostWalked} onDone={() => void close()} />;
  // Only for the moment between the choice being recorded and the screen closing.
  if (!active) return <ScreenBackground>{null}</ScreenBackground>;
  const site = active.appLabel;

  async function open() {
    if (demo) return router.back();
    await resolve('opened');
    await leavePause('app');
  }
  async function openNow() {
    if (demo) return router.back();
    if (await openInEmergency(active!.packageName, new Date(), true)) await open();
  }

  return (
    <PauseLayout
      icon={<AppIcon packageName={active.packageName} label={site} size={40} site />}
      name={site}
      emergency={<EmergencyOpen label={site} preview={demo} onConfirm={() => void openNow()} />}
      tone="sky"
      tag={tr('This site is on your list')}
      title={tr('Take a breath.')}
      sub={tr('That is what you agreed with yourself.')}
      turtle={<BreathingTurtle key={active.id} seconds={Math.max(1, active.shape.loops) * 8} onDone={() => setWaited(true)} pose="guard" tone="sky" />}
      actions={
        <>
          <PrimaryButton label={tr('Do something else')} onPress={() => setAway(true)} />
          <TextButton label={tr('Open anyway · {minutes} min', { minutes: GRACE_WINDOW_MIN })} disabled={!waited} onPress={() => void open()} style={{ opacity: waited ? 1 : 0.4 }} />
        </>
      }
    />
  );
}
