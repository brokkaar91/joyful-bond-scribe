import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StudentCheck } from '@/components/StudentCheck';
import { PREMIUM_POINTS } from '@/components/premiumPoints';
import {
  FreeVsPremium,
  GlassButton,
  Icon,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  TrialLine,
  useIntro,
  YourAppsPremium,
} from '@/components';
import { LIFETIME_DISCOUNT, PLAY_SUBSCRIPTIONS_URL, PREMIUM_PREVIEW, STUDENT_PLAN } from '@/config/billing';
import { hasPlaySubscription, ownedPlan, type OwnedPlan } from '@/lib/billingPlans';
import { appName } from '@/lib/appName';
import { timeBackFromTimers } from '@/lib/appTimers';
import { setSetting } from '@/db/repositories';
import { formatDay, formatDuration, formatMinutes } from '@/lib/format';
import { PREMIUM_FEATURE_COPY, activeApps, type PremiumFeature } from '@/lib/premium';
import { trialBadge, trialButton, trialLabel, welcomeToPremium } from '@/lib/trial';
import { formatYears, yearsLost } from '@/lib/years';
import { fallbackPlans, fetchPlans, purchase, restore, type Plan } from '@/services/billing';
import { restoreMessage } from '@/lib/billingErrors';
import { allowTrialReminder, notificationsAllowed } from '@/services/notifications';
import { studentVerifiedAt } from '@/services/student';
import { usePremium, setTryFree } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr, trCount } from '@/i18n';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The paywall (docs/DECISIONS.md, 2026-09-24). After onboarding it offers the
 * first month of the yearly plan for free; from a locked feature it names
 * that feature. It never hides the way out: "Continue with the free version"
 * is always on screen, and the price and first charge date sit right under
 * the button that starts it.
 */
export default function Paywall() {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ source?: string; feature?: string }>();
  const onboarding = params.source === 'onboarding';
  const feature = (params.feature ?? '') as PremiumFeature;
  const featureLine = PREMIUM_FEATURE_COPY[feature] as string | undefined;

  const available = usePremium((s) => s.available);
  const apply = usePremium((s) => s.apply);
  const baseline = useSettings((s) => s.baseline);
  const age = useSettings((s) => s.age);
  const apps = useUsage((s) => s.apps);
  const appTimers = useSettings((s) => s.appTimers);
  const play = useIntro();
  // Already on Premium: no list of plans to buy again (Geoff, 2026-12-19).
  const entitlement = usePremium((s) => s.entitlement);
  const owned = PREMIUM_PREVIEW ? null : ownedPlan(entitlement);

  const [student, setStudent] = useState(false);
  // The student price needs the school-email check (StudentCheck); it stays done on this phone.
  const [verified, setVerified] = useState(false);
  useEffect(() => {
    void studentVerifiedAt().then((at) => setVerified(at !== null));
  }, []);
  const [plans, setPlans] = useState<Plan[]>(() => fallbackPlans(false));
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(available);
  const [kind, setKind] = useState<Plan['kind']>('yearly');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [offerRestore, setOfferRestore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(available);
    setError('');
    setKind(student ? 'student' : 'yearly');
    void (async () => {
      const fetched = available ? await fetchPlans(student) : null;
      if (cancelled) return;
      setPlans(fetched && fetched.length > 0 ? fetched : fallbackPlans(student));
      setLive(!!fetched && fetched.length > 0);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [student, available]);

  const plan = plans.find((p) => p.kind === kind) ?? plans[0];
  const trial = plan?.trialDays ?? null;
  const firstCharge = trial ? Date.now() + trial * DAY_MS : null;
  // What the page is about, also while someone looks at a plan without a trial.
  const offer = plans.find((p) => p.trialDays)?.trialDays ?? null;

  // The user's own numbers, only when they were measured (never estimated).
  const mine = useMemo(() => {
    const before = baseline?.perAppDailyMinutes ?? {};
    const packages = activeApps(apps, true, before);
    const daily = [...packages].reduce((sum, p) => sum + (before[p] ?? 0), 0);
    return daily > 0 ? { daily, years: yearsLost(daily / 60, age) } : null;
  }, [apps, baseline, age]);

  // NO14: the years the timers just set out to win back, from the onboarding.
  const yearsBack = useMemo(() => timeBackFromTimers(appTimers, baseline?.perAppDailyMinutes ?? {}, age).yearsBy80, [appTimers, baseline, age]);
  const story = onboarding && !featureLine;

  // Free against Premium with the person's own apps, as soon as one of them rests.
  const freeApp = useSettings((s) => s.freeApp);
  const own = useMemo(() => {
    const before = baseline?.perAppDailyMinutes ?? {};
    const free = activeApps(apps, false, before, freeApp);
    return apps
      .filter((a) => a.selected && a.category !== 'ai')
      .map((a) => ({ pkg: a.package, label: appName(a.package, a.label), usual: Math.round(before[a.package] ?? 0), free: free.has(a.package) }))
      .sort((a, b) => Number(b.free) - Number(a.free) || b.usual - a.usual);
  }, [apps, baseline, freeApp]);
  const resting = own.filter((a) => !a.free);
  const withApps = resting.length > 0 && feature !== 'websites';
  const openDaily = resting.reduce((sum, a) => sum + a.usual, 0);

  function close() {
    if (onboarding || !router.canGoBack()) router.replace('/(tabs)/today');
    else router.back();
  }

  async function start() {
    if (!plan) return;
    setError('');
    setOfferRestore(false);
    if (PREMIUM_PREVIEW) {
      // Test builds: nothing is bought, Premium just goes on.
      await setTryFree(false);
      close();
      return;
    }
    if (!live) {
      setError(tr('Purchases are not available in this version yet. You can keep using the free version.'));
      return;
    }
    setBusy(true);
    // For the reminder before the first payment. Kept first: the store may
    // report the new trial before this call returns.
    if (trial) await setSetting('trialPrice', plan.price);
    const outcome = await purchase(plan);
    setBusy(false);
    if (!outcome.ok) {
      if (!outcome.cancelled) setError(outcome.message);
      setOfferRestore(outcome.restore);
      return;
    }
    await apply(outcome.entitlement);
    // Back to where Premium was wanted, with one plain confirmation. We promise a
    // reminder before the first payment, so without notifications we ask for them here.
    const m = welcomeToPremium(outcome.entitlement, Date.now(), await notificationsAllowed());
    close();
    Alert.alert(
      m.title,
      m.body,
      m.ask
        ? [
            { text: tr('Not now'), style: 'cancel' },
            { text: tr('Allow notifications'), onPress: () => void allowTrialReminder(outcome.entitlement).catch(() => undefined) },
          ]
        : undefined,
    );
  }

  async function onRestore() {
    setError('');
    setOfferRestore(false);
    setBusy(true);
    const outcome = await restore();
    setBusy(false);
    if (outcome.kind === 'restored') {
      await apply(outcome.entitlement);
      close();
    } else {
      setError(restoreMessage(outcome.kind));
    }
  }

  const ctaLabel = trial
    ? trialButton(trial)
    : plan?.kind === 'lifetime'
      ? tr('Get Premium for life')
      : tr('Continue with Premium');
  const fine = !plan
    ? ''
    : plan.kind === 'lifetime'
      ? plan.laterPrice
        ? tr('{price} once instead of {later}: a temporary launch offer. No subscription, nothing renews.', {
            price: plan.price,
            later: plan.laterPrice,
          })
        : tr('{price} once. No subscription, nothing renews.', { price: plan.price })
      : trial && firstCharge
        ? tr(
            'Free until {date}, then {price} a year. We remind you two days before. Cancel in Google Play before then and you pay nothing.',
            { date: formatDay(firstCharge), price: plan.price },
          )
        : plan.kind === 'monthly'
          ? tr('{price} a month. Renews automatically; cancel anytime in Google Play.', { price: plan.price })
          : tr('{price} a year. Renews automatically; cancel anytime in Google Play.', { price: plan.price });
  const needsCheck = student && !verified;

  /** Monthly to yearly: Google Play replaces the subscription, so there is never a second one. */
  async function switchToYearly() {
    setError('');
    const target = plans.find((p) => p.kind === 'yearly' && p.pkg);
    if (!live || !target) {
      setError(tr('Purchases are not available in this version yet.'));
      return;
    }
    setBusy(true);
    const outcome = await purchase(target, owned);
    setBusy(false);
    if (!outcome.ok) {
      if (!outcome.cancelled) setError(outcome.message);
      return;
    }
    await apply(outcome.entitlement);
    close();
  }

  if (owned) {
    return (
      <OnPremium
        owned={owned}
        yearlyPrice={owned === 'monthly' && live ? (plans.find((p) => p.kind === 'yearly')?.price ?? null) : null}
        busy={busy}
        error={error}
        onSwitch={() => void switchToYearly()}
        onClose={close}
      />
    );
  }

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.xl }]}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Close')}
            onPress={close}
            hitSlop={8}
            style={[styles.close, { borderColor: c.glassBorder, backgroundColor: c.glass }]}
          >
            <Icon name="close" size={18} color={c.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.head}>
          <Text style={[t.label, { color: c.accent }]}>{featureLine || !offer ? tr('Premium') : trialLabel(offer)}</Text>
          <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>
            {withApps
              ? resting.length === 1
                ? tr('{app} still opens without a pause', { app: resting[0]!.label })
                : trCount(resting.length, '{n} app still opens without a pause', '{n} apps still open without a pause')
              : featureLine ?? (story && yearsBack >= 0.1 ? tr('Keep your {years} years', { years: formatYears(yearsBack) }) : tr('Win back your evenings.'))}
          </Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {withApps
              ? resting.length === 1
                ? openDaily >= 5
                  ? tr('That was {time} a day. With Premium it gets a shield too.', { time: formatMinutes(openDaily) })
                  : tr('With Premium it gets a shield too.')
                : openDaily >= 5
                ? tr('Together that was {time} a day. With Premium they get a shield too.', { time: formatMinutes(openDaily) })
                : tr('With Premium they get a shield too.')
              : story
              ? tr('Everything is free for one app. With Premium it works for all your apps.')
              : mine
              ? tr('You spend {daily} a day in your chosen apps. At this pace that’s {years} years of your waking life by 80. Let’s win some back.', { daily: formatDuration(mine.daily), years: formatYears(mine.years) })
              : tr('Everything is open right away, for every app that pulls you in. And you see what you win back.')}
          </Text>
        </View>

        <View style={styles.steps}>
          {withApps ? (
            <YourAppsPremium apps={own} />
          ) : story ? (
            <FreeVsPremium play={play} />
          ) : (
            PREMIUM_POINTS.map((p) => (
              <View key={p.icon} style={styles.included}>
                <Icon name={p.icon} size={18} color={c.accent} />
                <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{p.text()}</Text>
              </View>
            ))
          )}
          {trial ? <TrialLine play={play} days={trial} /> : null}
        </View>

        <View accessibilityRole="radiogroup" style={styles.plans}>
          {loading ? <ActivityIndicator color={c.accent} /> : null}
          {plans.map((p) => (
            <PlanRow key={p.kind} plan={p} selected={p.kind === kind} onPress={() => setKind(p.kind)} />
          ))}
        </View>

        {needsCheck ? <StudentCheck onVerified={() => setVerified(true)} /> : null}

        <PrimaryButton label={busy ? tr('One moment…') : ctaLabel} disabled={busy || needsCheck} onPress={() => void start()} />
        {fine ? <Text style={[t.caption, styles.center, { color: c.textMuted }]}>{fine}</Text> : null}
        {error ? (
          <Text accessibilityRole="alert" style={[t.caption, styles.center, { color: c.amber }]}>
            {error}
          </Text>
        ) : null}
        {error && offerRestore ? <GlassButton label={tr('Restore purchases')} onPress={() => void onRestore()} /> : null}

        <TextButton label={tr('Continue with the free version')} onPress={close} />

        <View style={styles.links}>
          {STUDENT_PLAN ? (
            <Text accessibilityRole="button" onPress={() => setStudent(!student)} style={[t.caption, styles.link, { color: c.link }]}>
              {student ? tr('Show all plans') : tr('Student? See the student price')}
            </Text>
          ) : null}
          <Text accessibilityRole="button" onPress={() => void onRestore()} style={[t.caption, styles.link, { color: c.link }]}>
            {tr('Restore purchases')}
          </Text>
        </View>
        <Text style={[t.caption, styles.center, { fontSize: 12, color: c.textMuted }]}>
          {tr('Payments go through Google Play. Your usage data never leaves your phone.')}
        </Text>
      </ScrollView>
    </ScreenBackground>
  );

  function PlanRow({ plan: p, selected, onPress }: { plan: Plan; selected: boolean; onPress: () => void }) {
    const name = {
      yearly: tr('Yearly'),
      monthly: tr('Monthly'),
      lifetime: tr('Lifetime'),
      student: tr('Student, yearly'),
    }[p.kind];
    const sub =
      p.kind === 'lifetime'
        ? p.laterPrice
          ? tr('Launch offer · later {price}', { price: p.laterPrice })
          : tr('Pay once · yours for good')
        : p.perMonth
          ? tr('{price} a month', { price: p.perMonth })
          : tr('Cancel anytime');
    const badge = p.trialDays
      ? trialBadge(p.trialDays)
      : p.laterPrice
        ? tr('−{n}%', { n: LIFETIME_DISCOUNT })
        : null;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={
          p.trialDays
            ? `${name}, ${p.price}, ${trialBadge(p.trialDays)}`
            : p.laterPrice
              ? `${name}, ${p.price}, ${tr('Launch offer · later {price}', { price: p.laterPrice })}`
              : `${name}, ${p.price}`
        }
        onPress={onPress}
        style={[
          styles.plan,
          { borderColor: selected ? c.accent : c.glassBorder, backgroundColor: selected ? c.accentTint : c.glass },
        ]}
      >
        <View style={[styles.radio, { borderColor: selected ? c.accent : 'rgba(255,255,255,0.3)' }]}>
          {selected ? <View style={[styles.radioDot, { backgroundColor: c.accent }]} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.planName}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{name}</Text>
            {badge ? (
              <View style={[styles.badge, { backgroundColor: c.accent }]}>
                <Text style={[styles.badgeText, { color: c.textOnAccent }]}>{badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[t.caption, { color: c.textSecondary }]}>{sub}</Text>
        </View>
        <Text style={[t.heading, { color: c.textPrimary }]}>{p.price}</Text>
      </Pressable>
    );
  }
}

/** The paywall for someone who already has Premium: their plan, and a way to manage it. */
function OnPremium(props: {
  owned: OwnedPlan;
  yearlyPrice: string | null;
  busy: boolean;
  error: string;
  onSwitch: () => void;
  onClose: () => void;
}) {
  const { c, t } = useTheme();
  const insets = useSafeAreaInsets();
  const { owned } = props;
  const name = {
    monthly: tr('Monthly'),
    yearly: tr('Yearly'),
    student: tr('Student, yearly'),
    lifetime: tr('Premium for life'),
    other: tr('Premium'),
  }[owned];
  return (
    <ScreenBackground>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.head}>
          <Text style={[t.label, { color: c.accent }]}>{tr('Premium')}</Text>
          <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>{tr('You’re on Premium')}</Text>
          <Text style={[t.body, { color: c.textSecondary }]}>{tr('Your plan: {plan}', { plan: name })}</Text>
          {owned === 'lifetime' ? <Text style={[t.body, { color: c.textSecondary }]}>{tr('Paid once. Nothing renews.')}</Text> : null}
        </View>
        {owned === 'monthly' && props.yearlyPrice ? (
          <View style={styles.steps}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Switch to yearly')}</Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
              {tr('{price} a year instead of paying every month. Your monthly plan is replaced, never doubled, and Google Play credits what’s left of this month.', { price: props.yearlyPrice })}
            </Text>
            <PrimaryButton label={props.busy ? tr('One moment…') : tr('Switch to yearly')} disabled={props.busy} onPress={props.onSwitch} />
          </View>
        ) : null}
        {props.error ? (
          <Text accessibilityRole="alert" style={[t.caption, styles.center, { color: c.amber }]}>{props.error}</Text>
        ) : null}
        {hasPlaySubscription(owned) ? (
          <GlassButton label={tr('Manage subscription')} onPress={() => void Linking.openURL(PLAY_SUBSCRIPTIONS_URL)} />
        ) : null}
        <TextButton label={tr('Close')} onPress={props.onClose} />
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: space.xl, gap: space.lg },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end' },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  head: { gap: space.sm },
  steps: { gap: space.md },
  included: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  plans: { gap: space.sm },
  plan: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.base, paddingVertical: space.sm, borderRadius: 18, borderWidth: 1.5 },
  planName: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  badge: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  center: { textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: space.lg },
  link: { minHeight: MIN_TOUCH, textAlignVertical: 'center', paddingTop: 14, fontWeight: '600' },
});
