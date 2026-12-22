import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { languageName } from '@/i18n/detect';
import { AFTER_CHOICES, DEFAULT_DOOMSCROLL, effectiveSettings, type DoomscrollSettings } from '@/lib/doomscroll';
import type { Firmness } from '@/lib/firmness';
import { formatMinutes } from '@/lib/format';
import { shareMyData } from '@/services/exportData';
import { setupNotifications } from '@/services/notifications';
import { deleteEverything } from '@/services/reset';
import { usePermissions } from '@/store/permissions';
import { requirePremium, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { firstRunRoute } from '@/store/trial';

import FocusTileRow from '../FocusTileRow';
import TrialCard from '../TrialCard';
import { Group, GroupLabel, Row, SwitchRow } from '../ui/Rows';
import Sheet from '../ui/Sheet';

const LENGTHS: Firmness[] = ['gentle', 'balanced', 'strict'];
const lengthName = (f: Firmness) => ({ gentle: tr('Short'), balanced: tr('Normal'), strict: tr('Long') })[f];

function next<T>(list: readonly T[], now: T): T {
  return list[(list.indexOf(now) + 1) % list.length]!;
}

/** Settings of version Eenvoudig: what goes by itself, then the rest of the app in a few rows. */
export default function SettingsSheet({ onClose, onSuggestion }: { onClose: () => void; onSuggestion?: () => void }) {
  const settings = useSettings();
  const entitled = usePremium((s) => s.entitled);
  const [scroll, setScroll] = useState<Partial<DoomscrollSettings> | null>(null);
  useEffect(() => {
    void getSetting<Partial<DoomscrollSettings> | null>('doomscroll', null).then(setScroll);
  }, []);
  const scrollOn = settings.isModuleOn('doomscroll');
  const afterMin = effectiveSettings(scroll, entitled).afterMin;

  async function changeScroll() {
    if (!requirePremium('doomscroll')) return;
    // 10, 15, 20, 30, off, and round again.
    if (scrollOn && afterMin === AFTER_CHOICES[AFTER_CHOICES.length - 1]) {
      await settings.setModule('doomscroll', false);
      return;
    }
    const min = scrollOn ? next(AFTER_CHOICES as readonly number[], afterMin) : AFTER_CHOICES[0];
    // One time all day here; late in the evening it never waits longer than 15 minutes.
    const saved = { ...DEFAULT_DOOMSCROLL, ...(scroll ?? {}), afterMin: min, nightAfterMin: Math.min(15, min) };
    setScroll(saved);
    await setSetting('doomscroll', saved);
    if (!scrollOn) await settings.setModule('doomscroll', true);
  }

  async function headsUp(on: boolean) {
    await settings.setNudges({ triggers: { ...settings.nudges.triggers, budget80: on } });
    if (on && !usePermissions.getState().notifications) {
      await setupNotifications().catch(() => false);
      await usePermissions.getState().refresh();
    }
  }

  const tap = (run: () => void) => () => {
    if (settings.hapticsEnabled) void Haptics.selectionAsync().catch(() => undefined);
    run();
  };
  const to = (href: string) => () => router.push(href as never);

  function askDelete() {
    Alert.alert(tr('Delete everything?'), tr('Every pause, every total, every setting. This cannot be undone.'), [
      { text: tr('Keep it'), style: 'cancel' },
      { text: tr('Delete'), style: 'destructive', onPress: () => void deleteEverything().then(() => router.replace(firstRunRoute())) },
    ]);
  }

  return (
    <Sheet title={tr('Settings')} onClose={onClose}>
      <TrialCard onLeave={onClose} {...(onSuggestion ? { onSuggestion } : {})} />
      <GroupLabel>{tr('Goes by itself')}</GroupLabel>
      <Group>
        <Row
          title={tr('Pause when you open an app')}
          value={lengthName(settings.firmness.scroll)}
          onPress={tap(() => void settings.setFirmness('scroll', next(LENGTHS, settings.firmness.scroll)))}
        />
        <Row
          title={tr('Pause after a long scroll')}
          value={scrollOn ? formatMinutes(afterMin) : tr('Off')}
          onPress={tap(() => void changeScroll())}
        />
        <SwitchRow title={tr('Heads-up just before your limit')} value={settings.nudges.triggers.budget80} onChange={(on) => void headsUp(on)} />
      </Group>
      <Group>
        <FocusTileRow />
      </Group>
      <Group>
        <Row title={tr('Set everything yourself')} chevron onPress={() => router.navigate('/blocks')} />
      </Group>
      <Group>
        <Row title="Premium" chevron onPress={to('/settings/subscription')} />
        <Row title={tr('Language')} value={languageName(settings.language)} chevron onPress={to('/settings/language')} />
        <Row title={tr('Home-screen widgets')} chevron onPress={to('/settings/widgets')} />
        <Row title={tr('Permissions')} chevron onPress={to('/settings/permissions')} />
      </Group>
      <Group>
        <Row title={tr('Help')} chevron onPress={to('/help')} />
        <Row title={tr('About & privacy')} chevron onPress={to('/settings/about')} />
        <Row
          title={tr('Export my data')}
          onPress={() =>
            void shareMyData().then((ok) => {
              if (!ok) Alert.alert(tr('Export my data'), tr('The file could not be made just now. Try again in a moment.'));
            })
          }
        />
        <Row title={tr('Delete everything')} onPress={askDelete} />
      </Group>
    </Sheet>
  );
}
