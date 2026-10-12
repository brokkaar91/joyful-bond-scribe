import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';

import {
  GlassCard,
  HoldButton,
  PactPartSheet,
  PactSentence,
  PactTurnsInto,
  ReasonChips,
  SettingsScreen,
  TextButton,
} from '@/components';
import { dateLocale, tr } from '@/i18n';
import { defaultPact, isLighter, type Pact, type PactPart } from '@/lib/pact';
import { usePact } from '@/store/pact';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { space, useTheme } from '@/theme';

/**
 * Make or change the pact later (PA1 outside the onboarding). Firmer works now;
 * lighter starts tomorrow, so it can't be undone in a weak moment.
 */
export default function PactSettings() {
  const { c, t } = useTheme();
  const settings = useSettings();
  const apps = useUsage((s) => s.apps);
  const { pact, pending, loaded } = usePact();
  const chosen = useMemo(() => apps.filter((a) => a.selected && a.category === 'scroll').map((a) => a.package), [apps]);
  const [draft, setDraft] = useState<Pact | null>(null);
  const [part, setPart] = useState<PactPart | null>(null);

  useEffect(() => {
    if (!loaded) void usePact.getState().load();
  }, [loaded]);
  useEffect(() => {
    if (loaded && !draft) {
      setDraft(pending?.pact ?? pact ?? (chosen.length > 0 ? defaultPact(chosen, settings.baseline?.perAppDailyMinutes ?? {}, Date.now()) : null));
    }
  }, [loaded, draft, pact, pending, chosen, settings.baseline]);

  if (!loaded) return null;

  if (!draft) {
    return (
      <SettingsScreen backLabel={tr('Back')} title={tr('My pact')}>
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('Choose the apps that pull you in first, in Settings → Apps. Then make your pact here.')}</Text>
      </SettingsScreen>
    );
  }

  const lighter = pact ? isLighter(pact, draft) : false;
  const changed = JSON.stringify({ ...draft, signedAt: 0 }) !== JSON.stringify({ ...(pact ?? draft), signedAt: 0 });

  async function save() {
    if (!draft) return;
    if (!pact) {
      await usePact.getState().sign({ ...draft, signedAt: Date.now() });
      router.back();
      return;
    }
    const when = await usePact.getState().change(draft);
    if (when === 'now') {
      router.back();
      return;
    }
    Alert.alert(
      tr('Starts tomorrow'),
      tr('A lighter pact starts on {date}, so a weak moment can’t loosen it. Until then your pact stays as it is.', {
        date: new Date(when).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' }),
      }),
      [{ text: tr('OK'), onPress: () => router.back() }],
    );
  }

  function remove() {
    Alert.alert(tr('End your pact?'), tr('It ends tomorrow, like any lighter change. Your timers stay as they are.'), [
      { text: tr('Keep it'), style: 'cancel' },
      { text: tr('End it'), style: 'destructive', onPress: () => void usePact.getState().end().then(() => router.back()) },
    ]);
  }

  return (
    <SettingsScreen
      help="pact"
      backLabel={tr('Back')}
      title={pact ? tr('My pact') : tr('Make a pact with yourself')}
      subtitle={tr('Tap an underlined word to change it.')}
    >
      <GlassCard style={{ borderColor: 'rgba(52,211,153,0.35)' }}>
        <PactSentence pact={draft} onEdit={setPart} />
      </GlassCard>
      <ReasonChips pact={draft} onChange={setDraft} />
      <PactTurnsInto pact={draft} />
      {pending ? (
        <Text style={[t.caption, { color: c.amber }]}>
          {(pending.pact ? tr('A lighter version starts on {date}.') : tr('Your pact ends on {date}.')).replace(
            '{date}',
            new Date(pending.from).toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' }),
          )}
        </Text>
      ) : null}
      {!pact || changed ? (
        <HoldButton
          variant="primary"
          label={pact ? (lighter ? tr('Hold to change · starts tomorrow') : tr('Hold to change · {seconds} s', { seconds: 3 })) : tr('Hold to sign · {seconds} s', { seconds: 3 })}
          seconds={3}
          onConfirm={() => void save()}
        />
      ) : null}
      {pact && !(pending && !pending.pact) ? <TextButton label={tr('End my pact')} onPress={remove} style={{ marginTop: space.sm }} /> : null}
      <PactPartSheet part={part} pact={draft} onChange={setDraft} onClose={() => setPart(null)} />
    </SettingsScreen>
  );
}
