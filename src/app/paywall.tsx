import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StudentCheck } from '@/components/StudentCheck';
import {
  GlassButton,
  Icon,
  PrimaryButton,
  ScreenBackground,
  TextButton,
  OneOrAll,
} from '@/components';
import { LIFETIME_OFFER_ENDS, PLAY_SUBSCRIPTIONS_URL, PREMIUM_PREVIEW, STUDENT_PLAN } from '@/config/billing';
import { hasPlaySubscription, ownedPlan, type OwnedPlan } from '@/lib/billingPlans';
import { appName } from '@/lib/appName';
import { setSetting } from '@/db/repositories';
import { formatDay, formatMinutes } from '@/lib/format';
import { PREMIUM_FEATURE_COPY, activeApps, type PremiumFeature } from '@/lib/premium';
import { trialButton, trialLabel, welcomeToPremium } from '@/lib/trial';
import { fallbackPlans, fetchPlans, purchase, restore, type Plan } from '@/services/billing';
import { restoreMessage } from '@/lib/billingErrors';
import { allowTrialReminder, notificationsAllowed } from '@/services/notifications';
import { studentVerifiedAt } from '@/services/student';
import { usePremium, setTryFree } from '@/store/premium';
import { useSettings } from '@/store/settings';
import { useUsage } from '@/store/usage';
import { MIN_TOUCH, space, useTheme } from '@/theme';
import { tr } from '@/i18n';
import { Turtle } from '@/turtle';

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
  const apps = useUsage((s) => s.apps);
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
  /** The Free card is chosen: no plans, no prices, just on. */
  const [asFree, setAsFree] = useState(false);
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
  const openDaily = resting.reduce((sum, a) => sum + a.usual, 0);

  function close() {
    if (onboarding || !router.canGoBack()) router.replace('/(tabs)/today');
    else router.back();
  }

  /** Goes on without paying. A test build has Premium on by itself, so there it really goes off. */
  async function stayFree() {
    await setTryFree(true);
    close();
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
      ? tr('No subscription, nothing renews.')
      : trial
        ? tr('We remind you 2 days before. Cancel in Google Play before then and you pay nothing.')
        : tr('Renews automatically. Cancel anytime in Google Play.');
  // What is paid, and when, for the plan that is chosen.
  const again = plan ? (plan.kind === 'monthly' ? tr('{price}, every month', { price: plan.price }) : tr('{price}, once a year', { price: plan.price })) : '';
  const payments: { when: string; what: string }[] = !plan
    ? []
    : plan.kind === 'lifetime'
      ? [
          { when: tr('Today'), what: plan.price },
          { when: tr('After that'), what: tr('Nothing') },
        ]
      : trial && firstCharge
        ? [
            { when: tr('Today'), what: tr('Nothing') },
            { when: tr('From {date}', { date: formatDay(firstCharge) }), what: again },
          ]
        : [
            { when: tr('Today'), what: plan.price },
            { when: tr('After that'), what: again },
          ];
  // How much less a year costs than twelve single months.
  const month = plans.find((p) => p.kind === 'monthly')?.amount ?? 0;
  const year = plans.find((p) => p.kind === 'yearly')?.amount ?? 0;
  const saved = month > 0 && year > 0 ? Math.floor((1 - year / (month * 12)) * 100) : 0;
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
    <ScreenBackground high>
      <ScrollView
        style={{ marginTop: insets.top }}
        contentContainerStyle={[styles.content, { paddingTop: space.md, paddingBottom: space.lg }]}
      >
        {/* The label next to the cross, not under it: that is what brings the button into view on a normal phone. */}
        <View style={styles.topBar}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <View style={[styles.offer, { backgroundColor: c.goldTint, borderColor: c.goldBorder }]}>
              <Text style={[t.button, { fontSize: 15, lineHeight: 20, color: c.goldText }]}>{featureLine || !offer ? tr('Premium') : trialLabel(offer)}</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Close')}
            onPress={() => void (onboarding ? stayFree() : close())}
            hitSlop={8}
            style={[styles.close, { borderColor: c.glassBorder, backgroundColor: c.glass }]}
          >
            <Icon name="close" size={18} color={c.textPrimary} strokeWidth={2.6} />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <View style={[styles.head, { flex: 1 }]}>
          <Text accessibilityRole="header" style={[t.display, { color: c.textPrimary }]}>
            {tr('A guard for all your apps?')}
          </Text>
          <Text style={[t.body, { fontSize: 15, lineHeight: 21, color: c.textSecondary }]}>
            {openDaily >= 5
              ? resting.length === 1
                ? tr('{app} still opens without a shield. That was {time} a day.', { app: resting[0]!.label, time: formatMinutes(openDaily) })
                : tr('Your other apps still open without a shield. Together that was {time} a day.', { time: formatMinutes(openDaily) })
              : tr('One app is free, for good. With Premium he guards them all.')}
          </Text>
          </View>
          <Turtle pose="guard" height={136} skin="gold" move="idle" />
        </View>

        <View style={styles.steps}>
          <OneOrAll apps={own} free={asFree} onChoose={setAsFree} />
        </View>

        {asFree ? (
          <>
            <Text style={[t.body, { color: c.textSecondary }]}>
              {tr('You pay nothing, now or later. Want all your apps after all? You can switch to Premium anytime.')}
            </Text>
          </>
        ) : (
          <>
            <View accessibilityRole="radiogroup" style={styles.plans}>
              {loading ? <ActivityIndicator color={c.accent} /> : null}
              {plans.map((p) => (
                <PlanRow key={p.kind} plan={p} selected={p.kind === kind} onPress={() => setKind(p.kind)} />
              ))}
            </View>

            {payments.length > 0 ? (
              <View style={[styles.pay, { borderColor: c.hairline }]}>
                <Text style={[t.bodyMedium, { color: c.textSecondary }]}>{tr('What you pay')}</Text>
                {payments.map((x) => (
                  <View key={x.when} accessible style={styles.payRow}>
                    <Text style={[t.body, { color: c.textPrimary }]}>{x.when}</Text>
                    <Text style={[t.heading, { color: c.textPrimary }]}>{x.what}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {needsCheck ? <StudentCheck onVerified={() => setVerified(true)} /> : null}
          </>
        )}

        <View style={styles.links}>
          {STUDENT_PLAN ? (
            <Text accessibilityRole="button" onPress={() => {
                setAsFree(false);
                setStudent(!student);
              }} style={[t.caption, styles.link, { color: c.link }]}>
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

      {/* Outside the part that scrolls: what it starts, what it costs, and the way without paying are always in view. */}
      <View style={[styles.footer, { backgroundColor: c.bg, borderTopColor: c.hairline, paddingBottom: insets.bottom + space.sm }]}>
        {error ? <Text accessibilityRole="alert" style={[t.caption, styles.center, { color: c.amber }]}>{error}</Text> : null}
        {error && offerRestore ? <GlassButton label={tr('Restore purchases')} onPress={() => void onRestore()} /> : null}
        {asFree ? (
          <PrimaryButton label={tr('Continue with the free version')} onPress={() => void stayFree()} />
        ) : (
          <>
            <PrimaryButton label={busy ? tr('One moment…') : ctaLabel} disabled={busy || needsCheck} onPress={() => void start()} />
            {fine ? <Text style={[t.caption, styles.center, { color: c.textSecondary }]}>{fine}</Text> : null}
            <TextButton label={tr('Continue with the free version')} onPress={() => void stayFree()} style={styles.free} />
          </>
        )}
      </View>
    </ScreenBackground>
  );

  function PlanRow({ plan: p, selected, onPress }: { plan: Plan; selected: boolean; onPress: () => void }) {
    const name = {
      yearly: tr('Yearly'),
      monthly: tr('Monthly'),
      lifetime: tr('Lifetime'),
      student: tr('Student, yearly'),
    }[p.kind];
    const unit = p.kind === 'lifetime' ? tr('one time') : p.kind === 'monthly' ? tr('a month') : tr('a year');
    const sub =
      p.kind === 'lifetime'
        ? p.laterPrice && Date.now() < LIFETIME_OFFER_ENDS
          ? tr('Until {date}, then {price}', { date: formatDay(LIFETIME_OFFER_ENDS), price: p.laterPrice })
          : tr('Yours for good')
        : p.trialDays
          ? tr('First {days} days free', { days: p.trialDays })
          : tr('Cancel anytime');
    const badge = p.kind === 'yearly' && saved >= 10 ? tr('Save {n}%', { n: saved }) : null;
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={`${name}, ${p.price} ${unit}, ${sub}`}
        onPress={onPress}
        style={[
          styles.plan,
          { borderColor: selected ? c.ink : c.glassBorder, backgroundColor: selected ? c.accentTint : c.glass },
        ]}
      >
        <View style={[styles.radio, { borderColor: selected ? c.ink : c.glassBorder, backgroundColor: selected ? c.lime : 'transparent' }]}>
          {selected ? <Icon name="check" size={14} color={c.textOnAccent} strokeWidth={3.4} /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={styles.planName}>
            <Text style={[t.heading, { color: c.textPrimary }]}>{name}</Text>
            {badge ? (
              <View style={[styles.badge, { backgroundColor: c.gold }]}>
                <Text style={[t.button, { fontSize: 13, lineHeight: 17, color: c.textOnAccent }]}>{badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[t.caption, { color: p.trialDays ? c.link : c.textSecondary }]}>{sub}</Text>
        </View>
        <View style={styles.amount}>
          <Text style={[t.title, styles.price, { color: c.textPrimary }]}>{p.price}</Text>
          <Text style={[t.caption, { color: c.textSecondary }]}>{unit}</Text>
        </View>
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
      <ScrollView style={{ marginTop: insets.top }} contentContainerStyle={[styles.content, { paddingTop: space.xl, paddingBottom: insets.bottom + space.xl }]}>
        <View style={styles.head}>
          <Turtle pose="trophy" height={150} skin="gold" move="hop" style={{ alignSelf: 'center' }} />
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
  content: { flexGrow: 1, paddingHorizontal: space.lg, gap: space.base },
  footer: { borderTopWidth: 2, paddingHorizontal: space.lg, paddingTop: space.md, gap: 6 },
  free: { minHeight: 44 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.md },
  offer: { borderRadius: 16, borderWidth: 2, paddingHorizontal: 12, paddingVertical: 5 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: -space.sm },
  close: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 2, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center' },
  head: { gap: space.sm },
  steps: { gap: space.md },
  plans: { gap: space.sm },
  plan: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.base, paddingVertical: space.sm, borderRadius: 22, borderWidth: 2, borderBottomWidth: 4 },
  amount: { alignItems: 'flex-end' },
  price: { fontSize: 22, lineHeight: 28 },
  pay: { gap: space.sm, borderTopWidth: 2, borderBottomWidth: 2, paddingVertical: space.md },
  payRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: space.md },
  planName: { flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
  radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9 },
  center: { textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: space.lg },
  link: { minHeight: MIN_TOUCH, textAlignVertical: 'center', paddingTop: 14 },
});
