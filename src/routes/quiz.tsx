import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Sparkles } from "lucide-react";

export const Route = createFileRoute("/quiz")({
  component: Quiz,
  head: () => ({
    meta: [
      { title: "Begin Your Journey — Soul Direction" },
      {
        name: "description",
        content: "A guided purpose discovery quiz to uncover your soul's true direction.",
      },
    ],
    links: [{ rel: "canonical", href: "/quiz" }],
  }),
});

function Quiz() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>

        <div className="mt-16 text-center">
          <p className="mb-3 text-sm uppercase tracking-[0.3em] text-muted-foreground">
            Before we begin
          </p>
          <h1 className="font-display text-5xl md:text-6xl">
            Breathe. <em className="text-gradient-aurora">Settle in.</em>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            This is a sacred conversation with yourself. There are no right answers — only honest ones.
            Find a quiet place. Light a candle if you wish. The journey takes about ten minutes.
          </p>

          <div className="mt-10 rounded-3xl border border-border bg-card/40 p-8 text-left backdrop-blur-md">
            <h2 className="font-display text-2xl">What we'll explore</h2>
            <ul className="mt-4 space-y-2 text-muted-foreground">
              <li>· Your core values and what truly matters</li>
              <li>· Childhood passions and recurring themes</li>
              <li>· Natural gifts and quiet strengths</li>
              <li>· The lessons your soul keeps presenting</li>
              <li>· The work and life that would feel like coming home</li>
            </ul>
          </div>

          <button
            className="mt-10 inline-flex items-center gap-2 rounded-full bg-ember px-8 py-4 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02]"
            onClick={() => alert("The quiz experience is coming next — let me know to build it!")}
          >
            I'm ready <Sparkles className="h-4 w-4" />
          </button>
        </div>
      </div>
    </main>
  );
}
