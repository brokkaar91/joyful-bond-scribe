import { jsPDF } from "jspdf";

// Renders a soul direction reading (markdown) to a styled PDF and triggers download.
export function exportReadingPdf(markdown: string, createdAt?: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 56;
  const maxW = pageW - margin * 2;

  // Dark cosmic background
  doc.setFillColor(15, 12, 28);
  doc.rect(0, 0, pageW, pageH, "F");

  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageH - margin) {
      doc.addPage();
      doc.setFillColor(15, 12, 28);
      doc.rect(0, 0, pageW, pageH, "F");
      y = margin;
    }
  };

  const writeWrapped = (
    text: string,
    opts: { size: number; color: [number, number, number]; font?: "normal" | "bold" | "italic"; lineGap?: number; family?: string }
  ) => {
    const family = opts.family ?? "times";
    doc.setFont(family, opts.font ?? "normal");
    doc.setFontSize(opts.size);
    doc.setTextColor(...opts.color);
    const lines = doc.splitTextToSize(text, maxW) as string[];
    const lineH = opts.size * 1.35;
    for (const line of lines) {
      ensureSpace(lineH);
      doc.text(line, margin, y);
      y += lineH;
    }
    y += opts.lineGap ?? 4;
  };

  // Header line
  writeWrapped("SOUL DIRECTION", {
    size: 9,
    color: [200, 170, 110],
    font: "bold",
    family: "helvetica",
    lineGap: 2,
  });
  if (createdAt) {
    writeWrapped(
      new Date(createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
      { size: 9, color: [160, 150, 170], family: "helvetica", lineGap: 16 }
    );
  } else {
    y += 12;
  }

  // Parse markdown line by line
  const lines = markdown.split("\n");
  const stripInline = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1");

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      y += 6;
      continue;
    }
    if (line.startsWith("# ")) {
      y += 6;
      writeWrapped(stripInline(line.slice(2)), {
        size: 26,
        color: [230, 200, 140],
        font: "bold",
        lineGap: 10,
      });
    } else if (line.startsWith("## ")) {
      y += 10;
      writeWrapped(stripInline(line.slice(3)), {
        size: 16,
        color: [220, 215, 235],
        font: "bold",
        lineGap: 6,
      });
    } else if (/^[-*]\s+/.test(line)) {
      writeWrapped("•  " + stripInline(line.replace(/^[-*]\s+/, "")), {
        size: 11,
        color: [215, 210, 225],
        family: "helvetica",
        lineGap: 2,
      });
    } else {
      writeWrapped(stripInline(line), {
        size: 12,
        color: [220, 215, 230],
        lineGap: 4,
      });
    }
  }

  // Footer on last page
  ensureSpace(40);
  y = pageH - margin / 1.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(140, 130, 160);
  doc.text("Made with intention · Soul Direction", pageW / 2, y, { align: "center" });

  const stamp = (createdAt ? new Date(createdAt) : new Date()).toISOString().slice(0, 10);
  doc.save(`soul-direction-${stamp}.pdf`);
}

// Extracts the bullet-style "next steps" from a reading's markdown.
// Returns the cleaned step text strings, or [] if not found.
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
