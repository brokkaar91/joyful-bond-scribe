import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components';
import { tr } from '@/i18n';
import { formatClock, formatMinutes, numberSize } from '@/lib/format';
import { GRANTS, grantIndex, type AppNow, type Grant } from '@/lib/simple';
import { durationLabel } from '@/lib/slider';
import { requirePremium } from '@/store/premium';
import { useTheme } from '@/theme';

import { openTodayAgain, removeChosenApp, setClosedWhenUp, setGrant } from '../actions';
import { Group, Quiet, Row, SwitchRow } from '../ui/Rows';
import Sheet from '../ui/Sheet';
import StopSlider from '../ui/StopSlider';

function big(g: Grant): string {
  return g === 'closed' ? tr('Closed') : g === 'free' ? tr('Always open') : durationLabel(g);
}
function under(g: Grant): string {
  if (g === 'closed') return tr('It stays closed. In an emergency you can always open it.');
  if (g === 'free') return tr('No limit. Just a breath when you open it.');
  return tr('a day');
}

/** One app: how much time it gets a day, from closed to free. */
export default function AppSheet({ app, whenUp, onClose, say }: { app: AppNow; whenUp: boolean; onClose: () => void; say: (text: string) => void }) {
  const { c, t } = useTheme();
  const [grant, move] = useState<Grant>(app.grant);
  const notToday = app.closed?.why === 'not-today' ? app.closed.until : null;

  return (
    <Sheet
      title={app.label}
      subtitle={tr('{time} used today', { time: formatMinutes(app.usedMin) })}
      leading={<AppIcon packageName={app.packageName} label={app.label} size={52} />}
      onClose={onClose}
    >
      <View style={styles.big}>
        <Text style={[t.display, { fontSize: numberSize(big(grant), 48, 9), lineHeight: 54, color: c.textPrimary }]}>{big(grant)}</Text>
        <Text style={[t.body, { textAlign: 'center', color: c.textSecondary }]}>{under(grant)}</Text>
      </View>
      <View>
        <StopSlider
          count={GRANTS.length}
          index={grantIndex(grant)}
          label={tr('Time a day for {app}', { app: app.label })}
          valueText={big(grant)}
          onMove={(i) => move(GRANTS[i]!)}
          onDone={(i) => {
            // Let go where it stood: minutes from the other version stay as they are.
            if (i !== grantIndex(app.grant)) void setGrant(app.packageName, GRANTS[i]!);
          }}
        />
        <View style={styles.ends} importantForAccessibility="no-hide-descendants">
          <Text style={[t.body, styles.end, { color: c.textSecondary }]}>{tr('Closed')}</Text>
          <Text style={[t.body, styles.end, { color: c.textSecondary }]}>{tr('Always open')}</Text>
        </View>
      </View>
      {typeof grant === 'number' ? (
        <Group>
          <SwitchRow
            title={tr('Closed when your time is up')}
            detail={tr('Off, you get an extra pause')}
            value={whenUp}
            onChange={(on) => {
              if (on && !requirePremium('strict')) return;
              void setClosedWhenUp([app.packageName], on);
            }}
          />
        </Group>
      ) : null}
      {notToday !== null ? (
        <Group>
          <Row
            title={tr('Not today anymore')}
            detail={tr('Open again at {time}', { time: formatClock(new Date(notToday)) })}
            value={tr('Undo')}
            valueColor={c.link}
            onPress={() => void openTodayAgain(app.packageName).then(() => say(tr('{app} is open again.', { app: app.label })))}
          />
        </Group>
      ) : null}
      <Quiet
        label={tr('Remove from ScreenLimit')}
        onPress={() =>
          void removeChosenApp(app.packageName).then((gone) => {
            if (!gone) return;
            onClose();
            say(tr('{app} is no longer in ScreenLimit.', { app: app.label }));
          })
        }
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  big: { alignItems: 'center', minHeight: 100, justifyContent: 'center' },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  end: { fontSize: 15, lineHeight: 20 },
});
