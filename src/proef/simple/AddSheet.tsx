import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';

import { AppIcon, Icon, useNeedsAccessibility } from '@/components';
import { router } from 'expo-router';
import { categoryFor } from '@/data/apps';
import { tr } from '@/i18n';
import { byTime } from '@/lib/appRanking';
import { formatMinutes } from '@/lib/format';
import { FREE_LIMITS } from '@/lib/premium';
import { firstGrant } from '@/lib/simple';
import { normalizeSite } from '@/lib/sites';
import { usePhoneApps } from '@/store/icons';
import { requirePremium } from '@/store/premium';
import { useRankedApps } from '@/store/rankedApps';
import { useTheme } from '@/theme';

import { addChosenApp, setSites } from '../actions';
import { GROUP } from '../ui/colors';
import { Group, Row } from '../ui/Rows';
import Sheet from '../ui/Sheet';
import type { Now } from '../useNow';

/** One field for both: an app by its name, or, with a dot in it, a website. */
export default function AddSheet({ now, onClose, onAdded, say }: { now: Now; onClose: () => void; onAdded: (pkg: string) => void; say: (text: string) => void }) {
  const { c, t } = useTheme();
  const [query, setQuery] = useState('');
  const needsAccessibility = useNeedsAccessibility();
  const phoneApps = usePhoneApps();
  const ranked = useRankedApps(phoneApps);
  const chosen = useMemo(() => new Set(now.chosen.map((a) => a.package)), [now.chosen]);

  const q = query.trim().toLowerCase();
  const site = normalizeSite(q);
  const found = byTime(ranked.filter((a) => !chosen.has(a.packageName) && categoryFor(a.packageName) !== 'ai' && a.label.toLowerCase().includes(q)));
  const shown = found.slice(0, q ? 30 : 12);

  async function addApp(app: { packageName: string; label: string; dailyMinutes: number }) {
    if (!now.entitled && chosen.size >= FREE_LIMITS.scrollApps && !requirePremium('apps')) return;
    await addChosenApp(app, firstGrant(now.usual[app.packageName] ?? app.dailyMinutes));
    await now.reload();
    onAdded(app.packageName);
  }

  async function addSite(host: string) {
    if (!requirePremium('websites')) return;
    await setSites([...now.sites.filter((s) => s !== host), host]);
    await now.reload();
    onClose();
    // A website can only be seen through the accessibility service: say so instead of doing nothing.
    if (needsAccessibility) router.push('/health');
    else say(tr('{site} is now closed in your browser.', { site: host }));
  }

  const plus = <Icon name="plus" size={21} color={c.accent} />;
  return (
    <Sheet title={tr('App or website')} onClose={onClose} tall>
      <TextInput
        accessibilityLabel={tr('App or website')}
        value={query}
        onChangeText={setQuery}
        placeholder={tr('For example, type nytimes.com')}
        placeholderTextColor={c.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        style={[t.body, styles.field, { color: c.textPrimary }]}
      />
      {site || shown.length > 0 ? (
        <Group>
          {site ? (
            <Row
              title={site}
              detail={now.sites.includes(site) ? tr('Already closed') : tr('Website')}
              leading={<AppIcon packageName={site} label={site} size={37} site />}
              {...(now.sites.includes(site) ? {} : { trailing: plus, onPress: () => void addSite(site) })}
            />
          ) : null}
          {shown.map((a) => (
            <Row
              key={a.packageName}
              title={a.label}
              {...(a.dailyMinutes >= 1 ? { detail: tr('{time} a day', { time: formatMinutes(a.dailyMinutes) }) } : {})}
              leading={<AppIcon packageName={a.packageName} label={a.label} size={37} />}
              trailing={plus}
              onPress={() => void addApp(a)}
            />
          ))}
        </Group>
      ) : (
        <Text style={[t.body, { color: c.textSecondary }]}>{tr('No app with that name. For a website, type the whole address.')}</Text>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 56, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: GROUP, paddingHorizontal: 16 },
});
