import React, { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';

import { DETOX_TOGETHER_ENABLED } from '@/config/features';
import { myDetox, pendingLeagueCode } from '@/services/detox';
import { useSettings } from '@/store/settings';

/**
 * First launch goes to onboarding; after that, straight to Today. Installed
 * from a friend's Detox Together link (only with that build flag on): first
 * "Join <name>'s league"; the usual onboarding is offered later.
 */
export default function Index() {
  const { loaded, onboardingDone } = useSettings();
  const [league, setLeague] = useState<string | null | undefined>(DETOX_TOGETHER_ENABLED ? undefined : null);

  useEffect(() => {
    if (!DETOX_TOGETHER_ENABLED) return;
    void Promise.all([pendingLeagueCode(), myDetox()])
      .then(([code, mine]) => setLeague(code && !mine ? code : null))
      .catch(() => setLeague(null));
  }, []);

  if (!loaded || league === undefined) return null;
  if (league) return <Redirect href={{ pathname: '/detox/join', params: { code: league } }} />;
  return <Redirect href={onboardingDone ? '/(tabs)/today' : '/onboarding/welcome'} />;
}
