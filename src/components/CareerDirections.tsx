import { Briefcase, ArrowRight } from "lucide-react";
import type { SoulProfile } from "@/lib/soulProfile";

export function CareerDirections({ profile }: { profile: SoulProfile }) {
  const { career_directions } = profile;
  return (
    <section className="mt-12">
      <div className="text-center">
        <p className="text-[10px] uppercase tracking-[0.4em] text-muted-foreground">Working directions</p>
        <h2 className="mt-3 font-display text-3xl md:text-4xl">
          Paths that <em className="text-gradient-aurora">fit your soul</em>
        </h2>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
          Four directions where your gifts, lessons, and longings would land — and why.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
        {career_directions.map((c, i) => (
          <article
            key={c.title}
            className="group relative flex flex-col rounded-3xl border border-border bg-card/40 p-6 backdrop-blur-md transition hover:border-gold/40"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Direction {i + 1}</p>
                <h3 className="mt-2 flex items-center gap-2 font-display text-2xl text-foreground">
                  <Briefcase className="h-4 w-4 text-gold" />
                  {c.title}
                </h3>
              </div>
              <FitDial value={c.fit} />
            </div>

            <p className="mt-5 text-sm leading-relaxed text-foreground/85">{c.why}</p>

            <div className="mt-5 rounded-2xl border border-gold/15 bg-gold/5 p-4">
              <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">A day in this life</p>
              <p className="mt-1.5 font-display italic text-foreground/90">{c.day_in_life}</p>
            </div>

            <div className="mt-4 flex items-start gap-2 text-sm text-foreground/85">
              <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <span><span className="text-gold uppercase tracking-[0.2em] text-[10px] mr-2">First step</span>{c.first_step}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function FitDial({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;
  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg viewBox="0 0 56 56" className="h-14 w-14 -rotate-90">
        <circle cx="28" cy="28" r={r} stroke="currentColor" className="text-white/10" strokeWidth="3" fill="none" />
        <circle
          cx="28"
          cy="28"
          r={r}
          stroke="url(#fitGradient)"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-1000"
        />
        <defs>
          <linearGradient id="fitGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.82 0.14 80)" />
            <stop offset="100%" stopColor="oklch(0.68 0.15 320)" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-medium text-foreground tabular-nums leading-none">{value}</span>
        <span className="text-[8px] uppercase tracking-[0.2em] text-muted-foreground mt-0.5">fit</span>
      </div>
    </div>
  );
}
