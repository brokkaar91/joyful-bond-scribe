import React from 'react';

import { formatDuration } from '@/lib/format';
import { tr } from '@/i18n';

import { useCountUp } from './Motion';
import NumbersCard from './NumbersCard';

/**
 * The time lost and the times opened, on the pause (Geoff, 2026-10-12/13): two
 * big numbers that count up. With "Remove animations" on, they show at once.
 */

export default function TodayCard({ appLabel, minutes, opens }: { appLabel: string; minutes: number; opens: number }) {
  const shownMinutes = useCountUp(minutes, true);
  const shownOpens = useCountUp(opens, true);
  const small = shownMinutes < 60;
  return (
    <NumbersCard
      label={tr('Today on {app}: {time}, opened {n} times.', { app: appLabel, time: formatDuration(minutes), n: opens })}
      first={{
        value: small ? String(shownMinutes) : formatDuration(shownMinutes),
        ...(small ? { unit: tr('min') } : {}),
        widest: formatDuration(minutes),
        caption: tr('on {app} today', { app: appLabel }),
      }}
      second={{ value: `${shownOpens}×`, caption: opens > 1 ? tr('opened today') : tr('the first time today') }}
    />
  );
}
