import React from 'react';

import { SettingsScreen } from '@/components';
import { tr } from '@/i18n';

import { WebsitesPanel } from '../(tabs)/blocks';

/** Version Regels: Site block on a page of its own, the same as the third tab of Blocks in the real app. */
export default function Sites() {
  return (
    <SettingsScreen backLabel={tr('Rules')} title={tr('Site block')} help="websites">
      <WebsitesPanel />
    </SettingsScreen>
  );
}
