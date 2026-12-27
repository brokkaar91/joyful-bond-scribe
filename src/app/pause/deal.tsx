import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { AppIcon, BreathingShield, ClosedShield, ClosedSignStage, EmergencyOpen, GlassButton, Icon, NotificationsAsk, PauseLayout, PrimaryButton, ScreenBackground, TextButton, VioletButton, useMotionOn } from '@/components';
import { PlanWhy, SentenceWhy } from '@/deal/Sentence';
import { DEMOS, demoMoment, type DemoShield } from '@/deal/demo';
import { shieldFor } from '@/deal/words';
import { tr } from '@/i18n';
import { EXTRA_MIN, breathSeconds, choseInstead, type DealMoment } from '@/lib/deal';
import { appName } from '@/lib/appName';
import { canUndo, doneUntil } from '@/lib/doneForToday';
import { formatClock } from '@/lib/format';
import { firstStep, insteadButton, insteadIcon, insteadWord } from '@/lib/instead';
import { dealStateOf, doneSince, openFromShield } from '@/services/deal';
import { closeForToday, openAgainToday } from '@/services/doneForToday';
import { leavePause, openInEmergency } from '@/services/foregroundWatcher';
import { acceptNotifications, offerNotifications } from '@/services/notifications';
import { agreedPackages, openAgain } from '@/services/plans';
import { useDeal } from '@/store/deal';
import { useInstead } from '@/store/instead';
import { useAppIcons } from '@/store/icons';
import { usePause } from '@/store/pause';
import { useTheme } from '@/theme';

const LIGHT = '#F1EDFF';

/** The two bars of the ScreenLimit shield itself. */
function Bars({ size }: { size: number }) {
  const bar = { width: size * 0.1, height: size * 0.33, borderRadius: size * 0.05, backgroundColor: LIGHT };
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.07 }}>
      <View style={bar} />
      <View style={bar} />
    </View>
  );
}

/**
 * The shield of an agreement (docs/AFSPRAAK.md): one screen for every moment,
 * with the sentence on it and the word lit that applies now. Opening says what
 * is left today and asks whether they want this; the minutes in one go, the
 * evening and used up are the same screen in their own color. `demo` shows one without anything behind it.
 */
export default function DealShield() {
  const { c } = useTheme();
  const motion = useMotionOn();
  const labels = useAppIcons((s) => s.labels);
  const params = useLocalSearchParams<{ package?: string; label?: string; over?: string; demo?: string }>();
  const demo = DEMOS.find((d) => d.key === params.demo)?.key as DemoShield | undefined;
  const pkg = demo ? 'com.instagram.android' : (params.package ?? '');
  const app = demo ? 'Instagram' : (params.label ?? '');
  const over = demo ? DEMOS.some((d) => d.key === demo && d.over) : params.over === '1';
  const [shown, setShown] = useState<{ moment: DealMoment; at: number; /** Every app with an agreement that counts, for "all my apps". */ agreed: string[] } | null>(() => (demo ? { moment: demoMoment(demo, new Date()), at: Date.now(), agreed: [] } : null));
  const [waited, setWaited] = useState(false);
  /** "Done for today" was tapped only just now: a slip can be taken back here. */
  const [since, setSince] = useState<number | undefined>(undefined);
  /** Their minutes ran out without a word before it: then this shield asks whether they want one next time. */
  const [offer, setOffer] = useState(demo === 'moreFirst');

  /** One thing of their list, for this moment (src/lib/instead.ts). It stays until they ask for another. Undefined until it is known. */
  const [idea, setIdea] = useState<{ id: string; step: string | null } | null | undefined>(undefined);
  const [several, setSeveral] = useState(false);
  const another = useCallback(async (not?: string) => {
    const store = useInstead.getState();
    // Looking at an example: also without a list there is something to see.
    if (demo && (await store.load(), useInstead.getState().chosen.length === 0)) return setIdea({ id: 'read', step: firstStep('read', 0) });
    const id = await store.take(not);
    const { chosen, seen } = useInstead.getState();
    setSeveral(chosen.length > 1);
    setIdea(id ? { id, step: firstStep(id, (seen[id]?.times ?? 1) - 1) } : null);
  }, [demo]);
  useEffect(() => void another().catch(() => setIdea(null)), [another]);

  /** What holds now. Read once and then left alone: the screen must not change under a thumb. */
  const look = useCallback(async () => {
    if (demo) return;
    const [moment, tapped, agreed] = await Promise.all([dealStateOf(pkg), doneSince(pkg), agreedPackages()]);
    // Before it is drawn: a card that changes under a thumb is no good.
    if (over && moment && moment.state.kind !== 'open') setOffer(await offerNotifications().catch(() => false));
    setWaited(false);
    setSince(tapped);
    // Meanwhile it may be open ("Shield up" that was ended): then there is nothing to ask.
    if (!moment || moment.state.kind === 'open') {
      await usePause.getState().resolve('opened', { timed: true });
      await leavePause('app');
    } else setShown({ moment, at: Date.now(), agreed });
  }, [demo, over, pkg]);
  useEffect(() => void look(), [look]);

  const close = useCallback(async () => {
    if (demo) return router.back();
    await usePause.getState().resolve('let-go');
    await leavePause('home');
  }, [demo]);
  // Back never opens the app: it does the same as closing it.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void close();
      return true;
    });
    return () => sub.remove();
  }, [close]);

  // Only while the moment is read; a few thousandths of a second.
  if (!shown || idea === undefined) return <ScreenBackground>{null}</ScreenBackground>;
  const { moment, at, agreed } = shown;
  const { deal, state } = moment;
  const text = shieldFor(app, moment, over);
  const about = { packageName: pkg, label: app, tone: text.tone };

  async function open() {
    if (demo) return router.back();
    // The night may have begun while the shield was up: then it says so instead.
    if (!(await openFromShield(pkg))) return look();
    await usePause.getState().resolve('opened', { timed: true });
    await leavePause('app');
  }
  async function openNow() {
    if (demo) return router.back();
    if (!(await openInEmergency(pkg))) return;
    await usePause.getState().resolve('opened', { timed: true });
    await leavePause('app');
  }
  async function doneForToday() {
    if (demo) return router.back();
    await usePause.getState().resolve('let-go');
    await closeForToday(pkg);
    await leavePause('home');
  }
  async function endQuiet() {
    if (demo) return router.back();
    await openAgain();
    await look();
  }
  async function undo() {
    if (demo) return router.back();
    await openAgainToday(pkg);
    await look();
  }

  /** A set time ("Study") or "Shield up" is a plan of its own, so there it says nothing. */
  const instead = state.kind === 'closed' && state.why === 'quiet' ? null : idea;
  async function away() {
    // Counted for looking back: "14 times you chose something else".
    if (instead && !demo) await useDeal.getState().note(pkg, (r) => choseInstead(r, instead.id)).catch(() => undefined);
    await close();
  }

  const asks = state.kind === 'ask' || state.kind === 'extra';
  /** What opening it gives now: the minutes in one go, or what is left. */
  const minutes = state.kind === 'ask' && state.left !== null ? Math.min(deal.stretch, Math.ceil(state.left / 60_000)) : deal.stretch;
  return (
    <PauseLayout
      icon={<AppIcon packageName={pkg} label={app} size={40} />}
      name={app}
      feature={state.kind === 'closed' && state.why === 'quiet' ? (text.plan ? tr('Set time') : tr('Shield up')) : tr('My agreement')}
      preview={demo !== undefined}
      emergency={<EmergencyOpen label={app} preview={demo !== undefined} onConfirm={() => void openNow()} />}
      title={text.title}
      sub={text.sub}
      shield={
        text.mark === 'sign' ? (
          <ClosedSignStage key={at} play={motion} tone={text.tone} caption={text.caption} />
        ) : text.mark === 'breathe' ? (
          <BreathingShield key={at} seconds={breathSeconds(moment)} onDone={() => setWaited(true)} {...about} />
        ) : (
          <ClosedShield key={at} play={motion} caption={text.caption} {...about}>
            {(size) => (text.mark === 'pause' ? <Bars size={size} /> : <Icon name={text.mark === 'moon' ? 'moon' : 'lock'} size={size * 0.36} color={LIGHT} strokeWidth={2.2} />)}
          </ClosedShield>
        )
      }
      actions={
        <>
          {instead ? (
            <View style={styles.idea}>
              <PrimaryButton icon={insteadIcon(instead.id)} label={insteadButton(instead.id)} {...(instead.step ? { detail: instead.step } : {})} onPress={() => void away()} style={styles.fill} />
              {several ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr('Another idea')}
                  onPress={() => void another(instead.id).catch(() => undefined)}
                  style={({ pressed }) => [styles.swap, { backgroundColor: c.glass, borderColor: c.glassBorder, opacity: pressed ? 0.6 : 1 }]}
                >
                  <Icon name="swap" size={22} color={c.textPrimary} />
                </Pressable>
              ) : null}
            </View>
          ) : (
            <PrimaryButton label={over ? tr('I’m done') : tr('Do something else')} onPress={() => void away()} />
          )}
          {asks ? (
            <GlassButton
              disabled={!waited}
              label={
                state.kind === 'extra'
                  ? state.of === 'day' ? tr('{n} more minutes after all', { n: EXTRA_MIN }) : tr('Once more after all')
                  : state.more ? tr('{n} more min', { n: minutes }) : tr('Open for {n} min', { n: minutes })
              }
              onPress={() => void open()}
            />
          ) : null}
          {state.kind === 'ask' && !over && !state.more ? (
            <VioletButton label={tr('Done for today')} accessibilityHint={tr('{app} stays closed until {time}', { app, time: formatClock(doneUntil(new Date())) })} onPress={() => void doneForToday()} />
          ) : null}
          {state.kind === 'closed' && state.why === 'quiet' && !state.quiet.strict ? <TextButton label={text.plan ? tr('Open my apps again') : tr('Shield down')} onPress={() => void endQuiet()} /> : null}
          {state.kind === 'closed' && state.why === 'done' && canUndo(since) ? <TextButton label={tr('Tapped by mistake? Undo')} onPress={() => void undo()} /> : null}
        </>
      }
    >
      {offer ? (
        <NotificationsAsk
          title={tr('A message next time?')}
          why={tr('1 minute before your shield is back.')}
          yes={tr('Yes, please')}
          thanks={tr('Done. Next time you get a message 1 minute before.')}
          ask={demo ? async () => true : acceptNotifications}
          onNo={() => setOffer(false)}
        />
      ) : null}
      {/* One card at a time. And not where something else closes it: then the sentence has nothing to explain. */}
      {text.word && !offer ? <SentenceWhy app={app} deal={deal} word={text.word} instead={instead ? { text: insteadWord(instead.id), does: false } : null} /> : null}
      {text.plan ? <PlanWhy plan={text.plan} labels={Object.fromEntries(agreed.map((p) => [p, p === pkg ? app : appName(p, labels[p])]))} /> : null}
    </PauseLayout>
  );
}

const styles = StyleSheet.create({
  idea: { flexDirection: 'row', gap: 10 },
  fill: { flex: 1 },
  swap: { width: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
