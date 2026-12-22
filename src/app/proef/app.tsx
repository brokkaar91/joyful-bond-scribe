import React, { useEffect } from 'react';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, SettingsScreen } from '@/components';
import { tr } from '@/i18n';
import { formatClock } from '@/lib/format';
import { activeSchedules } from '@/lib/premium';
import { appSummary } from '@/lib/rules';
import { openTodayAgain, removeChosenApp } from '@/proef/actions';
import Steps from '@/proef/rules/Steps';
import { Group, Quiet, Row } from '@/proef/ui/Rows';
import { useNow } from '@/proef/useNow';
import { useTheme } from '@/theme';

/** Version Regels: the three steps for one app. */
export default function OneApp() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ package?: string }>();
  const now = useNow();
  const app = now.rows.find((r) => r.packageName === params.package);
  const gone = now.ready && !app;
  useEffect(() => {
    if (gone) router.replace('/blocks');
  }, [gone]);
  if (!app) return null;
  const notToday = app.closed?.why === 'not-today' ? app.closed.until : null;

  return (
    <SettingsScreen
      backLabel={tr('Rules')}
      title={app.label}
      subtitle={appSummary(app, activeSchedules(now.schedules, now.entitled), now.now)}
      headerRight={<AppIcon packageName={app.packageName} label={app.label} size={48} />}
    >
      {notToday !== null ? (
        <Group glass>
          <Row
            title={tr('Not today anymore')}
            detail={tr('Open again at {time}', { time: formatClock(new Date(notToday)) })}
            value={tr('Undo')}
            valueColor={c.link}
            onPress={() => void openTodayAgain(app.packageName)}
          />
        </Group>
      ) : null}
      {now.ready ? <Steps now={now} app={app} /> : null}
      <Quiet label={tr('Remove from ScreenLimit')} onPress={() => void removeChosenApp(app.packageName).then((ok) => (ok ? router.back() : undefined))} />
    </SettingsScreen>
  );
}
