import React, { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { AccessibilityFacts, BreathShield, ConsentCheck, RestrictedSettingsHelp, useOnShow } from '@/components';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { openAccessibilityWithConsent } from '@/services/accessibility';
import { usePermissions } from '@/store/permissions';
import { useTheme } from '@/theme';

import Page from '../ui/Page';
import SwitchPicture from './SwitchPicture';

/** why: Google's explanation and a yes. how: the picture. light: the way without the Accessibility Service. */
type At = 'why' | 'how' | 'light';

/**
 * The last step of the first minute in both versions of the trial app: one
 * switch instead of three. With the Accessibility Service on, Android lets the
 * pause come up without "display over other apps", and notifications are asked
 * later (HeadsUp.tsx). Whoever says no gets the slower way (CLAUDE.md rule 3),
 * and can say no to that as well.
 */
export default function SwitchOn({ next, onBack, back }: { next: () => void; onBack: () => void; back?: MutableRefObject<(() => boolean) | null> }) {
  const { c, t } = useTheme();
  const perms = usePermissions();
  const [at, setAt] = useState<At>('why');
  const [consent, setConsent] = useState(false);
  /** Sent to Android's page; whoever comes back without it on gets help. */
  const [sent, setSent] = useState(false);
  const [missed, setMissed] = useState(false);
  const wasSent = useRef(sent);
  wasSent.current = sent;

  useOnShow(
    useCallback(() => {
      void usePermissions
        .getState()
        .refresh()
        .then(() => {
          if (wasSent.current && !usePermissions.getState().accessibility) setMissed(true);
        });
    }, []),
  );

  const lightOn = perms.usageStats && perms.overlay;
  const done = perms.accessibility || (at === 'light' && lightOn);

  /** One page back inside this step; false when this is its first page. */
  const inside = () => {
    if (done || at === 'why') return false;
    setAt('why');
    return true;
  };
  const latest = useRef(inside);
  latest.current = inside;
  useEffect(() => {
    if (back) {
      back.current = () => latest.current();
      return () => {
        back.current = null;
      };
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => latest.current());
    return () => sub.remove();
  }, [back]);
  const goBack = () => {
    if (!inside()) onBack();
  };

  if (done) {
    return (
      <Page title={tr('Your shield is on')} text={perms.accessibility ? tr('That was all. ScreenLimit now steps in the moment you open an app.') : tr('That was all. The pause may come a moment later.')} button={tr('Continue')} onNext={next} onBack={goBack}>
        <View style={{ alignItems: 'center' }}>
          <BreathShield size={150} />
        </View>
      </Page>
    );
  }

  if (at === 'light') {
    const usage = !perms.usageStats;
    return (
      <Page
        title={tr('It works without it too')}
        text={tr('The pause then comes a moment later, and Site block doesn’t work. You only need this:')}
        button={tr('Open settings')}
        onNext={() => void (usage ? PauseLoopNative.openUsageAccessSettings() : PauseLoopNative.openOverlaySettings())}
        quiet={tr('Later')}
        onQuiet={next}
        onBack={goBack}
      >
        <Text style={[t.heading, { textAlign: 'center', color: c.textPrimary }]}>{usage ? tr('Usage access') : tr('Show on top of other apps')}</Text>
        <SwitchPicture key={usage ? 'usage' : 'overlay'} kind={usage ? 'usage' : 'overlay'} />
      </Page>
    );
  }

  if (at === 'how') {
    return (
      <Page
        title={missed ? tr('Not on yet') : tr('This is what you tap')}
        text={missed ? tr('Almost there. Try it once more.') : tr('Android opens its own settings now.')}
        button={tr('Open settings')}
        onNext={() => {
          setSent(true);
          void openAccessibilityWithConsent();
        }}
        quiet={tr('Not now')}
        onQuiet={() => setAt('light')}
        onBack={goBack}
      >
        <SwitchPicture kind="accessibility" />
        <RestrictedSettingsHelp key={missed ? 'open' : 'closed'} startOpen={missed} />
      </Page>
    );
  }

  return (
    <Page
      title={tr('How ScreenLimit knows when you open an app')}
      text={tr("For this we use Android's Accessibility Service. Here's what that means:")}
      above={<ConsentCheck checked={consent} onChange={setConsent} />}
      button={consent ? tr('Continue') : tr('Tick the box first')}
      disabled={!consent}
      onNext={() => setAt('how')}
      quiet={tr('Not now')}
      onQuiet={() => setAt('light')}
      onBack={goBack}
    >
      <AccessibilityFacts compact />
    </Page>
  );
}
