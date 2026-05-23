import { Sparkles, Flame, Droplet, Mountain, Wind, Star as StarIcon } from "lucide-react";
import { ELEMENT_META, type SoulProfile } from "@/lib/soulProfile";

const ELEMENT_ICON = {
  Fire: Flame,
  Water: Droplet,
  Earth: Mountain,
  Air: Wind,
  Aether: StarIcon,
} as const;

export function SoulInfographic({ profile }: { profile: SoulProfile }) {
  const { archetype, essence_words, traits, strengths, growth_edges } = profile;
  const meta = ELEMENT_META[archetype.element];
  const Icon = ELEMENT_ICON[archetype.element];

  return (
    <section className="mt-10 overflow-hidden rounded-3xl border border-border bg-card/40 backdrop-blur-md">
      {/* Hero band */}
      <div className={`relative bg-gradient-to-br ${meta.hue} px-8 py-10 md:px-12 md:py-14`}>
        <div className="absolute inset-0 starfield opacity-30 pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center text-center">
          <div
            className="relative mb-5 flex h-24 w-24 items-center justify-center rounded-full border border-gold/40"
            style={{ boxShadow: `0 0 60px -5px ${meta.color}` }}
          >
            <span
              className="absolute inset-0 rounded-full animate-glow"
              style={{ background: `radial-gradient(circle, ${meta.color} 0%, transparent 70%)`, opacity: 0.45 }}
            />
            <Icon className="relative h-10 w-10 text-gold" />
          </div>
          <p className="text-xs uppercase tracking-[0.4em] text-muted-foreground">You are</p>
          <h2 className="mt-3 font-display text-4xl md:text-5xl text-gradient-aurora">{archetype.name}</h2>
          <p className="mt-4 max-w-md font-display italic text-lg text-foreground/85">{archetype.tagline}</p>
          <div className="mt-6 flex items-center gap-6 text-xs uppercase tracking-[0.3em]">
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="text-gold text-base leading-none">{meta.glyph}</span>
              <span>{archetype.element}</span>
            </div>
            <span className="h-1 w-1 rounded-full bg-muted-foreground/50" />
            <p className="text-muted-foreground italic normal-case tracking-normal font-display text-sm">
              {archetype.symbol}
            </p>
          </div>
        </div>
      </div>

      {/* Essence words */}
      <div className="px-6 py-6 md:px-10 border-t border-border">
        <p className="text-center text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Essence</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {essence_words.map((w) => (
            <span
              key={w}
              className="rounded-full border border-gold/30 bg-gold/5 px-4 py-1.5 text-sm font-display tracking-wide text-foreground/90"
            >
              {w}
            </span>
          ))}
        </div>
      </div>

      {/* Trait bars */}
      <div className="px-6 py-8 md:px-10 border-t border-border">
        <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Inner constellation</p>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
          {traits.map((t) => (
            <div key={t.name}>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-foreground/90">{t.name}</span>
                <span className="text-xs text-gold tabular-nums">{t.score}</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-ember transition-all duration-1000"
                  style={{ width: `${t.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Strengths + edges */}
      <div className="grid grid-cols-1 md:grid-cols-2 border-t border-border">
        <div className="px-6 py-7 md:px-10 md:border-r border-border">
          <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.4em] text-muted-foreground">
            <Sparkles className="h-3 w-3 text-gold" /> Your gifts
          </p>
          <ul className="mt-4 space-y-3">
            {strengths.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm text-foreground/90">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="px-6 py-7 md:px-10 border-t md:border-t-0 border-border">
          <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Growth edges</p>
          <ul className="mt-4 space-y-3">
            {growth_edges.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm text-foreground/80">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full border border-gold/60" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
