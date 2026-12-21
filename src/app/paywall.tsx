import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StudentCheck } from '@/components/StudentCheck';
import {
  FreeVsPremium,
  GlassButton,
  Icon,
  type IconName,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  TrialLine,
  UnlockGrid,
  useIntro,
} from '@/components';
import { LIFETIME_DISCOUNT, PLAY_SUBSCRIPTIONS_URL, PREMIUM_PREVIEW, STUDENT_PLAN } from '@/config/billing';
import { hasPlaySubscription, ownedPlan, type OwnedPlan } from '@/lib/billingPlans';
import { timeBackFromTimers } from '@/lib/appTimers';
import { formatDuration } from '@/lib/format';
import { PREMIUM_FEATURE_COPY, activeApps, type PremiumFeature } from '@/lib/premium';
import { formatYears, yearsLost } from '@/lib/years';
import { fallbackPlans, fetchPlans, purchase, restore, type Plan } from '@/services/billing';
import { restoreMessage } from '@/lib/billingErrors';
import { startMyChallenge } from '@/services/challenge';
import { studentVerifiedAt } from '@/services/student';
import { PROEF } from '@/config/trial';
import { tryAsFree, usePremium } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { FEATURES } from '@/config/features';
import { dateLocale, tr, trCount } from '@/i18n';

const DAY_MS = 24 * 60 * 60 * 1000;

const INCLUDED: { icon: IconName; text: string }[] = [
  { icon: 'shield', get text() { return tr('Every app, and as many blocks as you need'); } },
  { icon: 'lock', get text() { return tr('Strict mode: blocks you can’t stop halfway'); } },
  { icon: 'wave', get text() { return tr('Scroll limit: your own time, and a darker screen'); } },
  { icon: 'globe', get text() { return FEATURES.ai ? tr('Block websites, and Think first on AI sites') : tr('Block websites in your browser'); } },
  { icon: 'bars', get text() { return tr('Your full weekly report and all your time back'); } },
];

function formatDay(date: Date): string {
  return date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' });
}

/**
 * The paywall (docs/DECISIONS.md, 2026-09-24). After onboarding it offers the
 * 7-day challenge, which is the free trial; from a locked feature it names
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
  const yearly = plans.find((p) => p.kind === 'yearly') ?? fallbackPlans(false)[0]!;
  const trial = plan?.trialDays ?? null;
  const firstCharge = trial ? new Date(Date.now() + trial * DAY_MS) : null;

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

  function close() {
    if (onboarding || !router.canGoBack()) router.replace('/(tabs)/today');
    else router.back();
  }

  async function start() {
    if (!plan) return;
    setError('');
    setOfferRestore(false);
    if (PROEF) {
      // The trial app sells nothing: the button simply opens everything.
      await tryAsFree(false);
      close();
      return;
    }
    if (PREMIUM_PREVIEW) {
      // Test builds: the whole week can be tried without a purchase.
      await startMyChallenge({ trialEndsAt: Date.now() + 7 * DAY_MS, yearlyPrice: yearly.price });
      router.replace('/challenge');
      return;
    }
    if (!live) {
      setError(tr('Purchases are not available in this version yet. You can keep using the free version.'));
      return;
    }
    setBusy(true);
    const outcome = await purchase(plan);
    setBusy(false);
    if (!outcome.ok) {
      if (!outcome.cancelled) setError(outcome.message);
      setOfferRestore(outcome.restore);
      return;
    }
    await apply(outcome.entitlement);
    const e = outcome.entitlement;
    const running = usePremium.getState().challenge;
    const runningNow = running && Date.now() < running.endsAt;
    if (e.kind === 'trial' || !runningNow) {
      await startMyChallenge({ trialEndsAt: e.kind === 'trial' ? e.expiresAt : null, yearlyPrice: yearly.price });
    }
    router.replace('/challenge');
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
    ? tr('Start my 7-day challenge')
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
          <Text style={[t.label, { color: c.accent }]}>{featureLine ? tr('Premium') : tr('Your 7-day challenge')}</Text>
          <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>
            {featureLine ?? (story && yearsBack >= 0.1 ? tr('Keep your {years} years', { years: formatYears(yearsBack) }) : tr('Win back your evenings.'))}
          </Text>
          <Text style={[t.body, { color: c.textSecondary }]}>
            {story
              ? tr('Free gives you the pause. Premium makes it hold, even at 23:30 on a weak evening.')
              : mine
              ? tr('You spend {daily} a day in your chosen apps. At this pace that’s {years} years of your waking life by 80. Let’s win some back.', { daily: formatDuration(mine.daily), years: formatYears(mine.years) })
              : tr('Seven days with everything unlocked. At the end you see what you won back, and you decide.')}
          </Text>
        </View>

        {story ? (
          <View style={styles.steps}>
            <FreeVsPremium play={play} />
            {trial ? <TrialLine play={play} /> : null}
          </View>
        ) : trial ? (
          <View style={styles.steps}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{tr('Something new every day')}</Text>
            <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
              {tr('Everything is on from the start. Each day we put one feature forward with a short how-to, and day 7 brings your report.')}
            </Text>
            <UnlockGrid day={1} />
          </View>
        ) : (
          <View style={styles.steps}>
            {INCLUDED.map((i) => (
              <View key={i.text} style={styles.included}>
                <Icon name={i.icon} size={18} color={c.accent} />
                <Text style={[t.body, { flex: 1, fontSize: 15, lineHeight: 21, color: c.textPrimary }]}>{i.text}</Text>
              </View>
            ))}
          </View>
        )}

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
      ? trCount(p.trialDays, '{n} DAY FREE', '{n} DAYS FREE')
      : p.laterPrice
        ? tr('−{n}%', { n: LIFETIME_DISCOUNT })
        : null;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={
          p.trialDays
            ? trCount(p.trialDays, '{name}, {price}, {n} day free', '{name}, {price}, {n} days free', { name, price: p.price })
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
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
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
