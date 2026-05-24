export type Element = "Fire" | "Water" | "Earth" | "Air" | "Aether";

export interface SoulProfile {
  archetype: {
    name: string;
    tagline: string;
    element: Element;
    symbol: string;
  };
  essence_words: string[];
  traits: { name: string; score: number }[];
  strengths: string[];
  growth_edges: string[];
  career_directions: {
    title: string;
    fit: number;
    why: string;
    day_in_life: string;
    first_step: string;
    trait_drivers?: { trait: string; weight: number }[];
  }[];
}

/** Derive top trait drivers per career when the AI omitted them. */
export function deriveTraitDrivers(
  career: SoulProfile["career_directions"][number],
  traits: SoulProfile["traits"],
): { trait: string; weight: number }[] {
  if (career.trait_drivers && career.trait_drivers.length) return career.trait_drivers;
  const hay = `${career.why} ${career.day_in_life} ${career.first_step}`.toLowerCase();
  const scored = traits
    .map((t) => ({
      trait: t.name,
      score: t.score,
      mentioned: hay.includes(t.name.toLowerCase()),
    }))
    .sort((a, b) => Number(b.mentioned) - Number(a.mentioned) || b.score - a.score)
    .slice(0, 3);
  const total = scored.reduce((s, x) => s + x.score, 0) || 1;
  return scored.map((s) => ({
    trait: s.trait,
    weight: Math.round((s.score / total) * 100),
  }));
}

export const ELEMENT_META: Record<Element, { color: string; glyph: string; hue: string }> = {
  Fire: { color: "oklch(0.68 0.20 35)", glyph: "△", hue: "from-orange-500/30 to-rose-500/10" },
  Water: { color: "oklch(0.68 0.14 230)", glyph: "▽", hue: "from-sky-500/30 to-indigo-500/10" },
  Earth: { color: "oklch(0.62 0.10 130)", glyph: "⬡", hue: "from-emerald-500/30 to-amber-500/10" },
  Air: { color: "oklch(0.82 0.08 220)", glyph: "○", hue: "from-cyan-300/30 to-violet-400/10" },
  Aether: { color: "oklch(0.72 0.16 310)", glyph: "✶", hue: "from-fuchsia-500/30 to-violet-500/10" },
};
