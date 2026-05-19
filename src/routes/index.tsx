import { createFileRoute, Link } from "@tanstack/react-router";
import heroAura from "@/assets/hero-aura.jpg";
import { Sparkles, Compass, Heart, Moon, Sun, Star } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Soul Direction — Discover the path that sets your soul on fire" },
      {
        name: "description",
        content:
          "A guided journey to uncover your life purpose through reflection, ritual, and an AI Soul Coach.",
      },
      { property: "og:title", content: "Soul Direction" },
      { property: "og:description", content: "Discover the path that sets your soul on fire." },
    ],
    links: [
      { rel: "canonical", href: "/" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Inter:wght@300;400;500;600&display=swap",
      },
    ],
  }),
});

const questions = [
  { icon: Sun, text: "Why am I here?" },
  { icon: Star, text: "What are my natural gifts?" },
  { icon: Moon, text: "What lessons is my soul learning?" },
  { icon: Compass, text: "What work aligns with my truth?" },
  { icon: Heart, text: "How do I live with meaning?" },
];

const features = [
  {
    icon: Sparkles,
    title: "Purpose Discovery Quiz",
    body: "A deep assessment exploring your values, gifts, childhood passions, and recurring life themes.",
  },
  {
    icon: Moon,
    title: "AI Soul Coach",
    body: "A gentle, intuitive guide offering personalized insights and reflective prompts whenever you need them.",
  },
  {
    icon: Compass,
    title: "Daily Direction",
    body: "Morning rituals, intentions, and small practices that keep you walking toward your highest path.",
  },
  {
    icon: Heart,
    title: "Soul Journal",
    body: "A private space to capture dreams, signs, and synchronicities — patterns of the universe revealed.",
  },
];

function Index() {
  return (
    <main className="relative overflow-hidden">
      <div className="absolute inset-0 starfield opacity-60 pointer-events-none" />

      {/* Nav */}
      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="flex items-center gap-2 font-display text-xl">
          <span className="inline-block h-2 w-2 rounded-full bg-ember animate-glow" />
          <span className="tracking-wide">Soul Direction</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link
            to="/profile"
            className="rounded-full px-4 py-2 text-sm text-muted-foreground transition hover:text-foreground"
          >
            My readings
          </Link>
          <Link
            to="/quiz"
            className="rounded-full border border-border bg-card/40 px-5 py-2 text-sm backdrop-blur-md transition hover:bg-card/70"
          >
            Begin
          </Link>
        </nav>

      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto grid max-w-6xl gap-12 px-6 pt-12 pb-32 md:grid-cols-2 md:items-center md:pt-20">
        <div>
          <p className="mb-6 text-sm uppercase tracking-[0.3em] text-muted-foreground">
            A spiritual compass
          </p>
          <h1 className="font-display text-5xl leading-[1.05] md:text-7xl">
            Discover the path that <span className="text-gradient-aurora italic">sets your soul on fire</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg text-muted-foreground">
            Soul Direction guides you through reflection, ritual, and intuitive wisdom to uncover why you're
            really here — and how to walk that path with courage.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              to="/quiz"
              className="group inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3.5 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02]"
            >
              Begin your journey
              <Sparkles className="h-4 w-4 transition group-hover:rotate-12" />
            </Link>
            <a
              href="#questions"
              className="inline-flex items-center rounded-full border border-border px-7 py-3.5 text-sm text-foreground/90 backdrop-blur-md transition hover:bg-card/40"
            >
              Read the questions
            </a>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -inset-8 rounded-full bg-accent/20 blur-3xl animate-glow" />
          <div className="relative overflow-hidden rounded-3xl border border-border animate-float">
            <img
              src={heroAura}
              alt="Silhouette glowing before a cosmic nebula"
              width={1536}
              height={1536}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Questions */}
      <section id="questions" className="relative z-10 mx-auto max-w-5xl px-6 py-24">
        <div className="mb-16 text-center">
          <p className="mb-3 text-sm uppercase tracking-[0.3em] text-muted-foreground">
            The five questions
          </p>
          <h2 className="font-display text-4xl md:text-5xl">
            Wisdom begins where <em className="text-gradient-aurora">you</em> ask
          </h2>
        </div>
        <ul className="space-y-px overflow-hidden rounded-2xl border border-border bg-card/30 backdrop-blur-md">
          {questions.map((q, i) => (
            <li
              key={q.text}
              className="flex items-center gap-6 border-b border-border px-8 py-7 last:border-0 transition hover:bg-card/50"
            >
              <span className="font-display text-2xl text-gold/70">0{i + 1}</span>
              <q.icon className="h-5 w-5 text-ember" />
              <span className="font-display text-2xl md:text-3xl">{q.text}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Features */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-24">
        <div className="mb-16 max-w-2xl">
          <p className="mb-3 text-sm uppercase tracking-[0.3em] text-muted-foreground">
            Your toolkit
          </p>
          <h2 className="font-display text-4xl md:text-5xl">A sanctuary for becoming</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {features.map((f) => (
            <article
              key={f.title}
              className="group relative overflow-hidden rounded-3xl border border-border bg-card/40 p-8 backdrop-blur-md transition hover:bg-card/60"
            >
              <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-ember/15 text-ember">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-2xl">{f.title}</h3>
              <p className="mt-3 text-muted-foreground">{f.body}</p>
              <div className="pointer-events-none absolute -bottom-12 -right-12 h-40 w-40 rounded-full bg-accent/10 blur-3xl transition group-hover:bg-accent/25" />
            </article>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative z-10 mx-auto max-w-3xl px-6 py-24 text-center">
        <div className="rounded-3xl border border-border bg-card/40 p-12 backdrop-blur-md md:p-16">
          <h2 className="font-display text-4xl md:text-5xl">
            Your soul is already <em className="text-gradient-aurora">whispering</em>
          </h2>
          <p className="mt-5 text-muted-foreground">
            Take ten quiet minutes. Answer honestly. Let your direction find you.
          </p>
          <Link
            to="/quiz"
            className="mt-10 inline-flex items-center gap-2 rounded-full bg-ember px-8 py-4 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02]"
          >
            Begin the journey
            <Sparkles className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="relative z-10 border-t border-border py-10 text-center text-sm text-muted-foreground">
        Made with intention · Soul Direction
      </footer>
    </main>
  );
}
