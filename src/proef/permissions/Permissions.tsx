import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { AccessibilityFacts, ConsentCheck, Icon, RestrictedSettingsHelp, useOnShow } from '@/components';
import { APP_NAME } from '@/config/trial';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { openAccessibilityWithConsent } from '@/services/accessibility';
import { usePermissions } from '@/store/permissions';
import { space, useTheme } from '@/theme';

import Page, { Private } from '../ui/Page';
import { Quiet } from '../ui/Rows';
import SwitchPicture from './SwitchPicture';

type SwitchKind = 'usage' | 'accessibility' | 'overlay';

/**
 * Everything ScreenLimit needs from Android on one screen, in both versions of
 * the trial app (Geoff, 2026-12-22: not two separate screens). Two switches;
 * the one that is next is open, and coming back opens the other one. Only the
 * Accessibility Service is hard to find, so only that one has the example that
 * looks like the phone's own settings (Geoff, 2026-12-22). Google's explanation
 * and the tick stay in front of it: ticking the box swaps the explanation for
 * the example. Whoever says no to it gets the slower way (CLAUDE.md rule 3).
 * Notifications are asked later (HeadsUp.tsx).
 */
export default function Permissions({ next, onBack }: { next: () => void; onBack: () => void }) {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const [skippedUsage, setSkippedUsage] = useState(false);
  const [light, setLight] = useState(false);
  const [consent, setConsent] = useState(false);
  /** The switch someone was sent to; whoever comes back without it on gets help. */
  const sent = useRef<SwitchKind | null>(null);
  const [missed, setMissed] = useState<SwitchKind | null>(null);

  useOnShow(
    useCallback(() => {
      void usePermissions
        .getState()
        .refresh()
        .then(() => {
          const now = usePermissions.getState();
          const on = { usage: now.usageStats, accessibility: now.accessibility, overlay: now.overlay };
          setMissed(sent.current && !on[sent.current] ? sent.current : null);
          sent.current = null;
        });
    }, []),
  );

  const { usageStats, accessibility, overlay } = perms;
  const slow = light && !accessibility;
  const second: SwitchKind = slow ? 'overlay' : 'accessibility';
  const secondOn = accessibility || (slow && overlay);
  const active: SwitchKind | null = !usageStats && !skippedUsage ? 'usage' : secondOn ? null : second;
  const needsTick = active === 'accessibility' && !consent;

  // The example has to be in view as a whole, without scrolling.
  const playing = active === 'accessibility' && consent;
  const small = useWindowDimensions().height < 740;

  function open() {
    if (!active) return next();
    sent.current = active;
    setMissed(null);
    if (active === 'usage') void PauseLoopNative.openUsageAccessSettings();
    else if (active === 'overlay') void PauseLoopNative.openOverlaySettings();
    else void openAccessibilityWithConsent();
  }

  function notNow() {
    setMissed(null);
    if (active === 'usage') setSkippedUsage(true);
    // The slower way looks at usage access; without that there is nothing left to ask.
    else if (active === 'accessibility' && usageStats) setLight(true);
    else next();
  }

  const notYet = missed && missed === active ? <Text style={[t.bodyMedium, { textAlign: 'center', color: c.amber }]}>{tr('Not on yet. Try it once more.')}</Text> : null;
  const findIt = (
    <>
      {notYet}
      <Text style={[t.body, { color: c.textPrimary }]}>{tr('Find {app} and turn the switch on.', { app: APP_NAME })}</Text>
    </>
  );

  return (
    <Page
      key={`${active}${needsTick}`}
      title={active ? tr('Two switches') : tr('Your shield is on')}
      text={
        playing
          ? undefined
          : active
            ? tr('Then ScreenLimit comes back. If not, tap back.')
            : slow
              ? tr('That was all. The pause may come a moment later.')
              : tr('That was all. ScreenLimit now steps in the moment you open an app.')
      }
      button={!active ? tr('Continue') : needsTick ? tr('Tick the box first') : tr('Open settings')}
      disabled={needsTick}
      onNext={open}
      {...(active ? { quiet: tr('Not now'), onQuiet: notNow } : {})}
      onBack={onBack}
      above={needsTick ? <ConsentCheck checked={consent} onChange={setConsent} /> : undefined}
    >
      <View style={{ gap: space.md }}>
        {playing && small && usageStats ? null : (
          <Switch n={1} title={tr('See your screen time')} text={tr('So you see at once which apps take your time.')} on={usageStats} open={active === 'usage'}>
            {findIt}
          </Switch>
        )}
        <Switch
          n={2}
          title={slow ? tr('Show on top of other apps') : tr('See which app opens')}
          text={slow ? tr('The slower way: the pause comes a moment later, and Site block doesn’t work.') : playing ? '' : tr('So the pause comes at the right moment.')}
          on={secondOn}
          open={active === second}
        >
          {needsTick ? (
            <View style={{ gap: space.sm }}>
              <Text style={[t.body, { color: c.textSecondary }]}>{tr("For this we use Android's Accessibility Service. Here's what that means:")}</Text>
              <AccessibilityFacts compact />
            </View>
          ) : slow ? (
            findIt
          ) : (
            <>
              {notYet}
              <SwitchPicture />
              <View>
                <RestrictedSettingsHelp key={missed ? 'open' : 'closed'} startOpen={missed === 'accessibility'} />
                <Quiet label={tr('Read the explanation again')} onPress={() => setConsent(false)} />
              </View>
            </>
          )}
        </Switch>
        <Private text={tr('It stays on this phone. No ads, no trackers.')} />
      </View>
    </Page>
  );
}

function Switch({ n, title, text, on, open, children }: { n: number; title: string; text: string; on: boolean; open: boolean; children: React.ReactNode }) {
  const { c, t } = useTheme();
  return (
    <View style={[styles.card, { borderColor: open ? c.accentBorder : c.glassBorder }]}>
      <View accessible accessibilityLabel={`${title}. ${on ? tr('Allowed') : text}`} style={styles.head}>
        <View style={[styles.number, { backgroundColor: on ? c.accent : 'rgba(255,255,255,0.12)' }]}>
          {on ? <Icon name="check" size={18} color={c.textOnAccent} strokeWidth={2.8} /> : <Text style={[t.heading, { fontSize: 15, color: c.textPrimary }]}>{n}</Text>}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[t.heading, { fontSize: 16, color: c.textPrimary }]}>{title}</Text>
          {on || !text ? null : <Text style={[t.caption, { fontSize: 14, lineHeight: 19, color: c.textSecondary }]}>{text}</Text>}
        </View>
      </View>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md, padding: space.md, borderRadius: 24, borderWidth: 1, backgroundColor: 'rgba(255,255,255,0.06)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  number: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
