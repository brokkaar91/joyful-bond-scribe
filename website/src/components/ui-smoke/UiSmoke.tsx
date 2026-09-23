import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import { useState } from 'react';

import { Area } from '@/components/charts/area';
import { AreaChart } from '@/components/charts/area-chart';
import { Grid } from '@/components/charts/grid';
import { Ring } from '@/components/charts/ring';
import { RingCenter } from '@/components/charts/ring-center';
import { RingChart } from '@/components/charts/ring-chart';
import { ChartTooltip } from '@/components/charts/tooltip';
import { XAxis } from '@/components/charts/x-axis';
import ShimmerText from '@/components/kokonutui/shimmer-text';
import { curveNatural } from '@visx/curve';

/**
 * Dev-only smoke test for the web UI stack (docs/UI-STACK.md): one KokonutUI
 * component, one Bklit UI chart and one Motion interaction, all on the site's
 * own tokens. Rendered only by src/dev/ui-smoke.astro, which exists in `astro dev` only.
 */

/** Sample numbers for the demo only — not measured data. */
const SAMPLE_LIMITS = [
  { label: 'Instagram', value: 52, maxValue: 60 },
  { label: 'TikTok', value: 38, maxValue: 45 },
  { label: 'YouTube', value: 18, maxValue: 30 },
];

/** Sample numbers for the demo only — not measured data. */
const SAMPLE_WEEK = [
  { date: new Date(2026, 8, 14), minutes: 131 },
  { date: new Date(2026, 8, 15), minutes: 118 },
  { date: new Date(2026, 8, 16), minutes: 96 },
  { date: new Date(2026, 8, 17), minutes: 104 },
  { date: new Date(2026, 8, 18), minutes: 82 },
  { date: new Date(2026, 8, 19), minutes: 90 },
  { date: new Date(2026, 8, 20), minutes: 71 },
];

const APPS = ['Instagram', 'TikTok', 'YouTube', 'Snapchat', 'Reddit'];

export default function UiSmoke() {
  const reduced = useReducedMotion();
  const [blocked, setBlocked] = useState(['Instagram', 'TikTok']);
  const available = APPS.filter((a) => !blocked.includes(a));

  return (
    // "user" follows the OS setting: transforms and layout moves are skipped
    // when Remove animations / prefers-reduced-motion is on.
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: 'easeOut' }}>
      <div className="grid gap-6 font-sans text-foreground">
        <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="k-title">
          <h2 id="k-title" className="m-0 text-sm font-semibold text-muted-foreground">
            1 · KokonutUI — shimmer-text
          </h2>
          {reduced ? (
            <p className="m-0 p-8 text-center text-3xl font-bold">Think before you prompt</p>
          ) : (
            <ShimmerText
              text="Think before you prompt"
              className="from-foreground via-primary to-foreground"
            />
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="b-title">
          <h2 id="b-title" className="m-0 text-sm font-semibold text-muted-foreground">
            2 · Bklit UI — ring-chart (sample data: minutes used of the daily limit)
          </h2>
          <div className="flex justify-center pt-4">
            <RingChart data={SAMPLE_LIMITS} size={260} strokeWidth={14}>
              {SAMPLE_LIMITS.map((item, i) => (
                <Ring index={i} key={item.label} />
              ))}
              <RingCenter defaultLabel="Minutes used" />
            </RingChart>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="a-title">
          <h2 id="a-title" className="m-0 text-sm font-semibold text-muted-foreground">
            2b · Bklit UI — area-chart (sample data: minutes a day)
          </h2>
          <div className="pt-4">
            <AreaChart data={SAMPLE_WEEK} animationDuration={1100}>
              <Grid horizontal />
              <Area dataKey="minutes" curve={curveNatural} strokeWidth={2.5} fillOpacity={0.4} />
              <XAxis />
              <ChartTooltip />
            </AreaChart>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-6" aria-labelledby="m-title">
          <h2 id="m-title" className="m-0 text-sm font-semibold text-muted-foreground">
            3 · Motion — list enter/exit and layout
          </h2>
          <ul className="m-0 mt-4 flex min-h-12 list-none flex-wrap gap-2 p-0" aria-label="Blocked apps">
            <AnimatePresence initial={false} mode="popLayout">
              {blocked.map((app) => (
                <motion.li
                  key={app}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setBlocked((b) => b.filter((x) => x !== app))}
                    aria-label={`Unblock ${app}`}
                    className="min-h-12 cursor-pointer rounded-full border-0 bg-primary px-4 text-base font-semibold text-primary-foreground"
                  >
                    {app} ×
                  </motion.button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            {available.map((app) => (
              <button
                key={app}
                type="button"
                onClick={() => setBlocked((b) => [...b, app])}
                className="min-h-12 cursor-pointer rounded-full border border-border bg-secondary px-4 text-base text-secondary-foreground"
              >
                Block {app}
              </button>
            ))}
          </div>
        </section>
      </div>
    </MotionConfig>
  );
}
