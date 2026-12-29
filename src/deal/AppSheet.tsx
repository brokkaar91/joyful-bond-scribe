import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { AppIcon, BottomSheet, GlassButton, PrimaryButton, TextButton } from '@/components';
import { tr } from '@/i18n';
import { firstOwn, isLooser, ownMax, withOwn } from '@/lib/deal';
import { dealsChanged } from '@/services/deal';
import { closeForToday, openAgainToday } from '@/services/doneForToday';
import { useDeal } from '@/store/deal';
import { space, useTheme } from '@/theme';

import { OwnStepper } from './Steppers';
import type { PactNow } from './usePact';
import { timeText } from './words';

/** One app of the agreement: its own maximum within the total, and closing it for today. */
export default function AppSheet({ pkg, pact, onClose }: { pkg: string | null; pact: PactNow; onClose: () => void }) {
  const row = pact.deals.find((d) => d.pkg === pkg);
  return row && pact.deal ? <Sheet key={row.pkg} row={row} pact={pact} onClose={onClose} /> : null;
}

function Sheet({ row, pact, onClose }: { row: PactNow['deals'][number]; pact: PactNow; onClose: () => void }) {
  const { c, t } = useTheme();
  const { pkg, label, state, record } = row;
  // The sentence that is being changed is the one that holds from tomorrow, when one waits.
  const deal = pact.saved?.next?.deal ?? pact.deal!;
  const before = ownMax(deal, pkg);
  const [own, setOwn] = useState<number | null>(before);
  const changed = own !== before;
  const wanted = withOwn(deal, pkg, own);
  const waits = changed && pact.held && isLooser(wanted, pact.deal!);
  const done = state.kind === 'closed' && state.why === 'done';

  async function save() {
    await useDeal.getState().change(wanted);
    await dealsChanged();
    await pact.reload();
    onClose();
  }
  async function today() {
    if (done) await openAgainToday(pkg);
    else await closeForToday(pkg);
    await pact.reload();
    onClose();
  }

  return (
    <BottomSheet
      visible
      onClose={onClose}
      footer={changed ? <PrimaryButton label={waits ? tr('From tomorrow') : tr('Save')} onPress={() => void save()} /> : <PrimaryButton label={tr('Done')} onPress={onClose} />}
    >
      <View style={styles.head}>
        <AppIcon packageName={pkg} label={label} size={52} />
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" numberOfLines={1} style={[t.title, { color: c.textPrimary }]}>{label}</Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
            {record.opens > 0 ? tr('{time} today, opened {n}×', { time: timeText(Math.floor(record.spent / 60_000) * 60_000), n: record.opens }) : tr('Not opened today')}
          </Text>
        </View>
      </View>
      {pact.mine.length > 1 || own !== null ? (
        <View style={{ gap: space.sm }}>
          <Text style={[t.heading, { color: c.textPrimary }]}>{tr('A limit of its own')}</Text>
          <OwnStepper value={own} total={deal.day} first={firstOwn(deal)} onChange={setOwn} />
          <Text style={[t.caption, { color: c.textSecondary }]}>
            {waits
              ? tr('You opened your apps already today, so more room starts tomorrow.')
              : own === null
                ? tr('Without one, {app} can use everything you have together.', { app: label })
                : own === 0
                  ? tr('{app} stays closed, every day.', { app: label })
                  : tr('Of the minutes you have together. When they are up, only {app} closes.', { app: label })}
          </Text>
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        <GlassButton label={done ? tr('Open it again today') : tr('Close it for today')} onPress={() => void today()} />
        <TextButton label={tr('Add or remove apps')} onPress={() => { onClose(); router.push('/settings/apps'); }} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', gap: space.md } });
