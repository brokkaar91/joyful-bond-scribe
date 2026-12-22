import React, { useCallback, useEffect, useState } from 'react';

import { getSetting, setSetting } from '@/db/repositories';
import { tr } from '@/i18n';
import { PauseLoopNative } from '@/native/PauseLoopNative';
import { canAskNotifications, scheduleWeeklyReport, setupNotifications } from '@/services/notifications';
import { usePermissions } from '@/store/permissions';
import { useSettings } from '@/store/settings';

import { AskCard } from '../Suggestion';
import type { Now } from '../useNow';

const KEY = 'trial.headsUpAsked';

/**
 * Notifications are not part of the first minute. After the first full day
 * the home screen asks once, with what they are for; the answer is final here
 * (Settings still has the switch).
 */
export function useHeadsUp(now: Now, say: (text: string) => void) {
  const checked = usePermissions((s) => s.checked);
  const allowed = usePermissions((s) => s.notifications);
  const [asked, setAsked] = useState(true);
  useEffect(() => {
    void getSetting<boolean>(KEY, false).then(setAsked);
  }, []);

  const answer = useCallback(
    async (yes: boolean) => {
      setAsked(true);
      await setSetting(KEY, true);
      const { nudges, setNudges } = useSettings.getState();
      await setNudges({ triggers: { ...nudges.triggers, budget80: yes } });
      if (!yes) return;
      const popup = await canAskNotifications().catch(() => false);
      const ok = await setupNotifications().catch(() => false);
      if (ok) await scheduleWeeklyReport().catch(() => undefined);
      // A no in Android's own question is a no; its settings page is only for when that question can't come.
      else if (!popup) await PauseLoopNative.openNotificationSettings();
      await usePermissions.getState().refresh();
      if (ok) say(tr('Done. You get a heads-up just before your time is up.'));
    },
    [say],
  );

  const hasLimit = now.rows.some((r) => typeof r.grant === 'number');
  return { shown: !asked && checked && !allowed && hasLimit && now.days.length > 0, answer };
}

export function HeadsUpCard({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  return <AskCard text={tr('Shall I give you a heads-up just before your time is up?')} yes={tr('Yes, please')} onAnswer={onAnswer} />;
}
