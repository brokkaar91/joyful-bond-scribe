import { jsPDF } from "jspdf";
import type { SoulProfile } from "@/lib/soulProfile";
import { deriveTraitDrivers } from "@/lib/soulProfile";

const TRAIT_PALETTE: [number, number, number][] = [
  [230, 200, 140], // gold
  [200, 130, 210], // violet
  [120, 200, 220], // cyan
  [230, 130, 110], // ember
  [150, 210, 170], // sage
  [195, 165, 230], // lilac
];

const BG: [number, number, number] = [15, 12, 28];
const BG_SOFT: [number, number, number] = [24, 20, 44];
const GOLD: [number, number, number] = [230, 200, 140];
const GOLD_SOFT: [number, number, number] = [200, 170, 110];
const TEXT: [number, number, number] = [225, 220, 235];
const MUTED: [number, number, number] = [160, 150, 175];
const ACCENT: [number, number, number] = [196, 140, 230];

export function exportReadingPdf(
  markdown: string,
  createdAt?: string,
  profile?: SoulProfile | null,
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 56;
  const maxW = pageW - margin * 2;

  const paintBackground = () => {
    doc.setFillColor(...BG);
    doc.rect(0, 0, pageW, pageH, "F");
    // soft top vignette
    for (let i = 0; i < 30; i++) {
      doc.setFillColor(BG_SOFT[0], BG_SOFT[1], BG_SOFT[2]);
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.03 }));
      doc.rect(0, i * 4, pageW, 4, "F");
    }
    // reset opacity
    doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
    // little star dots
    doc.setFillColor(...GOLD);
    const stars: [number, number, number][] = [
      [80, 90, 0.6], [pageW - 110, 140, 0.5], [60, pageH - 180, 0.4],
      [pageW - 80, pageH - 220, 0.5], [pageW / 2, 60, 0.3],
    ];
    for (const [x, y, op] of stars) {
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: op }));
      doc.circle(x, y, 1.2, "F");
    }
    doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
  };

  const newPage = () => {
    doc.addPage();
    paintBackground();
  };

  paintBackground();
  let y = margin;

  const ensure = (needed: number) => {
    if (y + needed > pageH - margin - 24) {
      newPage();
      y = margin;
    }
  };

  const text = (
    s: string,
    opts: {
      size: number;
      color?: [number, number, number];
      font?: "normal" | "bold" | "italic";
      family?: "times" | "helvetica";
      gap?: number;
      align?: "left" | "center";
      x?: number;
    },
  ) => {
    const family = opts.family ?? "times";
    doc.setFont(family, opts.font ?? "normal");
    doc.setFontSize(opts.size);
    doc.setTextColor(...(opts.color ?? TEXT));
    const lines = doc.splitTextToSize(s, maxW) as string[];
    const lineH = opts.size * 1.35;
    for (const line of lines) {
      ensure(lineH);
      const x = opts.align === "center" ? pageW / 2 : opts.x ?? margin;
      doc.text(line, x, y, opts.align === "center" ? { align: "center" } : undefined);
      y += lineH;
    }
    y += opts.gap ?? 4;
  };

  const hr = (color: [number, number, number] = GOLD_SOFT, opacity = 0.35) => {
    ensure(20);
    doc.setDrawColor(...color);
    doc.setLineWidth(0.5);
    doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity }));
    doc.line(margin, y, pageW - margin, y);
    doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
    y += 14;
  };

  // -------- PAGE 1: COVER --------
  y = pageH / 2 - 140;
  text("SOUL DIRECTION", { size: 9, color: GOLD_SOFT, font: "bold", family: "helvetica", align: "center", gap: 28 });

  // sigil
  const cx = pageW / 2;
  doc.setDrawColor(...GOLD);
  doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.7 }));
  doc.setLineWidth(0.8);
  doc.circle(cx, y, 28);
  doc.setLineWidth(0.4);
  doc.circle(cx, y, 36);
  doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
  doc.setFont("times", "italic");
  doc.setFontSize(22);
  doc.setTextColor(...GOLD);
  doc.text("✶", cx, y + 7, { align: "center" });

  y += 70;
  if (profile?.archetype) {
    text("You are", { size: 9, color: MUTED, family: "helvetica", align: "center", gap: 10 });
    text(profile.archetype.name, { size: 36, color: GOLD, font: "bold", align: "center", gap: 8 });
    text(profile.archetype.tagline, { size: 13, color: TEXT, font: "italic", align: "center", gap: 18 });
    text(`${profile.archetype.element}  ·  ${profile.archetype.symbol}`, {
      size: 9,
      color: MUTED,
      family: "helvetica",
      align: "center",
    });
  } else {
    // pull H1 from markdown
    const h1 = (markdown.split("\n").find((l) => l.startsWith("# ")) ?? "# Your Soul Direction").slice(2);
    text(h1, { size: 32, color: GOLD, font: "bold", align: "center", gap: 12 });
  }

  // footer date
  const stamp = (createdAt ? new Date(createdAt) : new Date());
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text(
    stamp.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
    pageW / 2,
    pageH - margin,
    { align: "center" },
  );

  // -------- PAGE 2: INFOGRAPHIC --------
  if (profile) {
    newPage();
    y = margin;
    text("Your inner constellation", { size: 9, color: GOLD_SOFT, font: "bold", family: "helvetica", gap: 4 });
    text("A portrait of your essence", { size: 24, color: GOLD, font: "bold", gap: 10 });
    hr();

    // Essence words pill row (manual)
    text("ESSENCE", { size: 8, color: MUTED, family: "helvetica", font: "bold", gap: 6 });
    let px = margin;
    doc.setFont("times", "italic");
    doc.setFontSize(11);
    for (const w of profile.essence_words) {
      const tw = doc.getTextWidth(w) + 18;
      if (px + tw > pageW - margin) { px = margin; y += 24; }
      doc.setDrawColor(...GOLD);
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.5 }));
      doc.roundedRect(px, y - 12, tw, 18, 9, 9, "S");
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
      doc.setTextColor(...TEXT);
      doc.text(w, px + tw / 2, y + 1, { align: "center" });
      px += tw + 6;
    }
    y += 28;

    // Trait bars
    text("INNER TRAITS", { size: 8, color: MUTED, family: "helvetica", font: "bold", gap: 10 });
    const barW = maxW;
    for (const t of profile.traits) {
      ensure(28);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...TEXT);
      doc.text(t.name, margin, y);
      doc.setTextColor(...GOLD);
      doc.text(`${t.score}`, pageW - margin, y, { align: "right" });
      y += 6;
      // bg
      doc.setFillColor(255, 255, 255);
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.07 }));
      doc.roundedRect(margin, y, barW, 4, 2, 2, "F");
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
      // fill
      doc.setFillColor(...GOLD);
      doc.roundedRect(margin, y, (barW * t.score) / 100, 4, 2, 2, "F");
      y += 16;
    }

    y += 6;
    hr();

    // Strengths + edges side-by-side
    const colW = (maxW - 20) / 2;
    const startY = y;
    // left
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("YOUR GIFTS", margin, y);
    let ly = y + 14;
    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...TEXT);
    for (const s of profile.strengths) {
      const lines = doc.splitTextToSize("•  " + s, colW) as string[];
      for (const l of lines) { doc.text(l, margin, ly); ly += 13; }
      ly += 4;
    }
    // right
    const rx = margin + colW + 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("GROWTH EDGES", rx, startY);
    let ry = startY + 14;
    doc.setFont("times", "normal");
    doc.setFontSize(10);
    doc.setTextColor(...TEXT);
    for (const s of profile.growth_edges) {
      const lines = doc.splitTextToSize("◦  " + s, colW) as string[];
      for (const l of lines) { doc.text(l, rx, ry); ry += 13; }
      ry += 4;
    }
    y = Math.max(ly, ry) + 8;
  }

  // -------- READING PAGES --------
  newPage();
  y = margin;
  text("The reading", { size: 9, color: GOLD_SOFT, font: "bold", family: "helvetica", gap: 4 });
  text("Woven from your reflections", { size: 22, color: GOLD, font: "bold", gap: 10 });
  hr();

  const stripInline = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1");
  for (const raw of markdown.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) { y += 6; continue; }
    if (line.startsWith("# ")) {
      y += 4;
      text(stripInline(line.slice(2)), { size: 22, color: GOLD, font: "bold", gap: 8 });
    } else if (line.startsWith("## ")) {
      y += 10;
      text(stripInline(line.slice(3)), { size: 14, color: ACCENT, font: "bold", family: "helvetica", gap: 6 });
    } else if (/^[-*]\s+/.test(line)) {
      text("•  " + stripInline(line.replace(/^[-*]\s+/, "")), {
        size: 11, color: TEXT, family: "helvetica", gap: 2,
      });
    } else {
      text(stripInline(line), { size: 12, color: TEXT, gap: 4 });
    }
  }

  // -------- CAREER DIRECTIONS --------
  if (profile?.career_directions?.length) {
    newPage();
    y = margin;
    text("Working directions", { size: 9, color: GOLD_SOFT, font: "bold", family: "helvetica", gap: 4 });
    text("Paths that fit your soul", { size: 22, color: GOLD, font: "bold", gap: 6 });
    text(
      "Four directions where your gifts, lessons, and longings would land — and why.",
      { size: 10, color: MUTED, family: "helvetica", gap: 10 },
    );
    hr();

    for (let i = 0; i < profile.career_directions.length; i++) {
      const c = profile.career_directions[i];
      ensure(140);
      // card frame
      const cardY = y;
      const cardH = 0; // computed after
      doc.setDrawColor(...GOLD);
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.25 }));

      // number + title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(`DIRECTION ${String(i + 1).padStart(2, "0")}`, margin + 14, y + 22);
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
      doc.setFont("times", "bold");
      doc.setFontSize(18);
      doc.setTextColor(...GOLD);
      doc.text(c.title, margin + 14, y + 42);
      // fit pill
      const fitX = pageW - margin - 14 - 60;
      doc.setDrawColor(...GOLD);
      doc.roundedRect(fitX, y + 22, 60, 22, 11, 11, "S");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...GOLD);
      doc.text(`${c.fit}% fit`, fitX + 30, y + 37, { align: "center" });

      y += 60;
      // why
      doc.setFont("times", "normal");
      doc.setFontSize(11);
      doc.setTextColor(...TEXT);
      for (const l of doc.splitTextToSize(c.why, maxW - 28) as string[]) {
        ensure(15); doc.text(l, margin + 14, y); y += 15;
      }
      y += 6;
      // day in life
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text("A DAY IN THIS LIFE", margin + 14, y); y += 12;
      doc.setFont("times", "italic");
      doc.setFontSize(11);
      doc.setTextColor(...TEXT);
      for (const l of doc.splitTextToSize(c.day_in_life, maxW - 28) as string[]) {
        ensure(15); doc.text(l, margin + 14, y); y += 15;
      }
      y += 6;
      // first step
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text("FIRST STEP", margin + 14, y); y += 12;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...TEXT);
      for (const l of doc.splitTextToSize("→  " + c.first_step, maxW - 28) as string[]) {
        ensure(14); doc.text(l, margin + 14, y); y += 14;
      }
      // card border around content
      doc.setDrawColor(...GOLD);
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.2 }));
      doc.roundedRect(margin, cardY, maxW, y - cardY + 14, 10, 10, "S");
      doc.setGState(new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 1 }));
      y += 28;
      // suppress unused warning
      void cardH;
    }
  }

  // footers on all pages
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Made with intention · Soul Direction", margin, pageH - 24);
    doc.text(`${p} / ${total}`, pageW - margin, pageH - 24, { align: "right" });
  }

  const fileStamp = stamp.toISOString().slice(0, 10);
  doc.save(`soul-direction-${fileStamp}.pdf`);
}

// Extracts the bullet-style "next steps" from a reading's markdown.
export function extractNextSteps(markdown: string): string[] {
  if (!markdown) return [];
  const lines = markdown.split("\n");
  const startIdx = lines.findIndex((l) => /^##\s+/i.test(l) && /next step/i.test(l));
  if (startIdx === -1) return [];
  const steps: string[] = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const l = lines[i].trim();
    if (l.startsWith("## ") || l.startsWith("# ")) break;
    if (/^[-*]\s+/.test(l)) {
      steps.push(l.replace(/^[-*]\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1"));
    }
  }
  return steps;
}
