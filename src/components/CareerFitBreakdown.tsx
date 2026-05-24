import * as React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { SoulProfile } from "@/lib/soulProfile";
import { deriveTraitDrivers } from "@/lib/soulProfile";

// Aurora palette — kept consistent with the rest of the page.
const TRAIT_COLORS = [
  "oklch(0.82 0.14 80)",   // gold
  "oklch(0.68 0.15 320)",  // violet
  "oklch(0.72 0.12 200)",  // cyan
  "oklch(0.70 0.18 25)",   // ember
  "oklch(0.78 0.10 150)",  // sage
  "oklch(0.75 0.13 290)",  // lilac
];

export function CareerFitBreakdown({ profile }: { profile: SoulProfile }) {
  const { traits, career_directions } = profile;

  // Stable color per trait name across all bars.
  const colorByTrait = React.useMemo(() => {
    const map: Record<string, string> = {};
    traits.forEach((t, i) => {
      map[t.name] = TRAIT_COLORS[i % TRAIT_COLORS.length];
    });
    return map;
  }, [traits]);

  // Build chart rows: each career → contribution = (trait weight % * trait score) scaled to fit.
  const { rows, traitKeys } = React.useMemo(() => {
    const usedTraits = new Set<string>();
    const rows = career_directions.map((c) => {
      const drivers = deriveTraitDrivers(c, traits);
      const weighted = drivers.map((d) => {
        const t = traits.find((x) => x.name.toLowerCase() === d.trait.toLowerCase());
        const traitScore = t?.score ?? 70;
        // Each driver contribution = weight% of fit, modulated slightly by trait strength.
        const raw = (d.weight / 100) * c.fit * (0.6 + (traitScore / 100) * 0.6);
        return { trait: d.trait, value: raw };
      });
      // Normalize so segments sum exactly to fit (clean bar = fit score).
      const sum = weighted.reduce((s, x) => s + x.value, 0) || 1;
      const normalized = weighted.map((w) => ({
        ...w,
        value: Math.round((w.value / sum) * c.fit),
      }));
      const row: Record<string, string | number> = { name: c.title, fit: c.fit };
      normalized.forEach((n) => {
        row[n.trait] = n.value;
        usedTraits.add(n.trait);
      });
      return row;
    });
    return { rows, traitKeys: Array.from(usedTraits) };
  }, [career_directions, traits]);

  return (
    <section className="mt-12">
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground">
          Career fit breakdown
        </p>
        <h2 className="mt-3 font-display text-3xl md:text-4xl">
          What <em className="text-gradient-aurora">drives</em> each direction
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          The traits that pull you toward each path — segments sum to the overall fit score.
        </p>
      </div>

      <div className="mt-8 rounded-3xl border border-border bg-card/40 p-5 md:p-7 backdrop-blur-md">
        <div className="h-[360px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={rows}
              layout="vertical"
              margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
              barCategoryGap={16}
            >
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={{ fill: "oklch(0.7 0.02 280)", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "oklch(0.3 0.02 280 / 0.4)" }}
                tickFormatter={(v) => `${v}`}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={140}
                tick={{ fill: "oklch(0.85 0.02 280)", fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ fill: "oklch(1 0 0 / 0.04)" }}
                contentStyle={{
                  background: "oklch(0.18 0.02 280 / 0.95)",
                  border: "1px solid oklch(0.4 0.05 280 / 0.4)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                labelStyle={{ color: "oklch(0.95 0.02 280)", fontWeight: 500 }}
                formatter={(value: number, name: string) => [`${value} pts`, name]}
              />
              {traitKeys.map((trait, i) => (
                <Bar
                  key={trait}
                  dataKey={trait}
                  stackId="fit"
                  radius={i === 0 ? [6, 0, 0, 6] : i === traitKeys.length - 1 ? [0, 6, 6, 0] : 0}
                >
                  {rows.map((_, idx) => (
                    <Cell key={idx} fill={colorByTrait[trait] ?? TRAIT_COLORS[i % TRAIT_COLORS.length]} />
                  ))}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {traitKeys.map((trait) => (
            <div key={trait} className="flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: colorByTrait[trait] }}
              />
              <span className="text-foreground/85">{trait}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
