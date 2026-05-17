import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, Sun, Star, Moon, Compass, Heart, Check } from "lucide-react";

export const Route = createFileRoute("/quiz")({
  component: Quiz,
  head: () => ({
    meta: [
      { title: "Begin Your Journey — Soul Direction" },
      { name: "description", content: "A guided purpose discovery quiz to uncover your soul's true direction." },
    ],
    links: [{ rel: "canonical", href: "/quiz" }],
  }),
});

type QuestionType = "choice" | "multi" | "text";

interface Question {
  id: string;
  icon: typeof Sun;
  theme: string;
  prompt: string;
  subtitle: string;
  type: QuestionType;
  options?: string[];
  placeholder?: string;
}

const QUESTIONS: Question[] = [
  {
    id: "sun",
    icon: Sun,
    theme: "Your Sun",
    prompt: "What lights you up from within?",
    subtitle: "When do you feel most alive — fully yourself, with time disappearing?",
    type: "choice",
    options: [
      "Creating something with my hands or imagination",
      "Helping someone through a hard moment",
      "Learning a new idea that reframes the world",
      "Leading or building something with others",
      "Being immersed in nature or movement",
    ],
  },
  {
    id: "star",
    icon: Star,
    theme: "Your Star",
    prompt: "Which of these gifts come most naturally?",
    subtitle: "Select all that quietly feel true. Don't overthink it.",
    type: "multi",
    options: [
      "Listening deeply",
      "Seeing patterns",
      "Telling stories",
      "Holding space for emotion",
      "Designing or making beauty",
      "Solving complex problems",
      "Teaching or guiding",
      "Building, fixing, organising",
    ],
  },
  {
    id: "moon",
    icon: Moon,
    theme: "Your Moon",
    prompt: "What lesson keeps reappearing in your life?",
    subtitle: "The quiet pattern your soul seems to be circling back to.",
    type: "text",
    placeholder: "Write whatever comes — even one sentence is enough...",
  },
  {
    id: "compass",
    icon: Compass,
    theme: "Your Compass",
    prompt: "What does a life of true meaning look like to you?",
    subtitle: "Not the version you should want. The one that makes you exhale.",
    type: "choice",
    options: [
      "Quiet depth — craft, family, presence",
      "Bold impact — changing systems, building movements",
      "Wandering wonder — exploration, freedom, curiosity",
      "Devoted service — uplifting others one by one",
      "Sacred expression — art, voice, beauty",
    ],
  },
  {
    id: "heart",
    icon: Heart,
    theme: "Your Heart",
    prompt: "If fear stepped aside, what would you finally begin?",
    subtitle: "The thing you whisper about but haven't yet claimed.",
    type: "text",
    placeholder: "Name it here, even softly...",
  },
];

type Answer = string | string[];

function Quiz() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [done, setDone] = useState(false);

  const total = QUESTIONS.length;
  const q = QUESTIONS[step];
  const current = answers[q?.id];

  const hasAnswer =
    q?.type === "multi"
      ? Array.isArray(current) && current.length > 0
      : typeof current === "string" && current.trim().length > 0;

  function setAnswer(value: Answer) {
    setAnswers((a) => ({ ...a, [q.id]: value }));
  }

  function toggleMulti(opt: string) {
    const list = Array.isArray(current) ? current : [];
    setAnswer(list.includes(opt) ? list.filter((x) => x !== opt) : [...list, opt]);
  }

  function next() {
    if (step < total - 1) setStep(step + 1);
    else setDone(true);
  }
  function prev() {
    if (step > 0) setStep(step - 1);
  }

  const progress = ((step + (done ? 1 : 0)) / total) * 100;

  if (done) {
    return (
      <main className="relative min-h-screen overflow-hidden">
        <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
        <div className="relative z-10 mx-auto max-w-2xl px-6 py-16">
          <div className="text-center">
            <div className="mx-auto mb-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-ember glow">
              <Sparkles className="h-7 w-7 text-primary-foreground" />
            </div>
            <p className="mb-3 text-sm uppercase tracking-[0.3em] text-muted-foreground">Your reflection</p>
            <h1 className="font-display text-5xl md:text-6xl">
              The threads of <em className="text-gradient-aurora">your soul</em>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground">
              Here is what you shared. Sit with these. Your AI Soul Coach will weave them into a direction next.
            </p>
          </div>

          <div className="mt-12 space-y-4">
            {QUESTIONS.map((qq) => {
              const a = answers[qq.id];
              const Icon = qq.icon;
              return (
                <div key={qq.id} className="rounded-3xl border border-border bg-card/40 p-6 backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <Icon className="h-5 w-5 text-gold" />
                    <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">{qq.theme}</p>
                  </div>
                  <p className="mt-2 font-display text-2xl">{qq.prompt}</p>
                  <div className="mt-3 text-foreground/90">
                    {Array.isArray(a) ? (
                      <div className="flex flex-wrap gap-2">
                        {a.map((x) => (
                          <span key={x} className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-sm">
                            {x}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="italic text-muted-foreground">"{a as string}"</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-12 flex flex-col items-center gap-4">
            <button
              className="inline-flex items-center gap-2 rounded-full bg-ember px-8 py-4 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02]"
              onClick={() => {
                const payload = {
                  answers,
                  questions: QUESTIONS.map((qq) => ({ id: qq.id, theme: qq.theme, prompt: qq.prompt })),
                };
                sessionStorage.setItem("soulDirection", JSON.stringify(payload));
                navigate({ to: "/reading" });
              }}
            >
              Reveal my direction <Sparkles className="h-4 w-4" />
            </button>
            <button
              className="text-sm text-muted-foreground hover:text-foreground"
              onClick={() => {
                setAnswers({});
                setStep(0);
                setDone(false);
              }}
            >
              Start over
            </button>
          </div>
        </div>
      </main>
    );
  }

  const Icon = q.icon;

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
            {step + 1} / {total}
          </p>
        </div>

        <div className="mt-6 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-ember transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-12">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-gold/40 bg-gold/10">
              <Icon className="h-5 w-5 text-gold" />
            </div>
            <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">{q.theme}</p>
          </div>

          <h1 className="mt-6 font-display text-4xl md:text-5xl leading-tight">
            {q.prompt}
          </h1>
          <p className="mt-4 text-muted-foreground">{q.subtitle}</p>

          <div className="mt-10 space-y-3">
            {q.type === "choice" &&
              q.options!.map((opt) => {
                const selected = current === opt;
                return (
                  <button
                    key={opt}
                    onClick={() => setAnswer(opt)}
                    className={`group flex w-full items-center justify-between gap-4 rounded-2xl border p-5 text-left backdrop-blur-md transition ${
                      selected
                        ? "border-gold/60 bg-gold/10 glow"
                        : "border-border bg-card/40 hover:border-gold/30 hover:bg-card/60"
                    }`}
                  >
                    <span className="text-base">{opt}</span>
                    {selected && <Check className="h-5 w-5 text-gold" />}
                  </button>
                );
              })}

            {q.type === "multi" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {q.options!.map((opt) => {
                  const list = Array.isArray(current) ? current : [];
                  const selected = list.includes(opt);
                  return (
                    <button
                      key={opt}
                      onClick={() => toggleMulti(opt)}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left backdrop-blur-md transition ${
                        selected
                          ? "border-gold/60 bg-gold/10"
                          : "border-border bg-card/40 hover:border-gold/30"
                      }`}
                    >
                      <span className="text-sm">{opt}</span>
                      {selected && <Check className="h-4 w-4 text-gold" />}
                    </button>
                  );
                })}
              </div>
            )}

            {q.type === "text" && (
              <textarea
                value={(current as string) || ""}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder={q.placeholder}
                rows={5}
                maxLength={1000}
                className="w-full resize-none rounded-2xl border border-border bg-card/40 p-5 text-base backdrop-blur-md placeholder:text-muted-foreground/60 focus:border-gold/50 focus:outline-none focus:ring-2 focus:ring-gold/20"
              />
            )}
          </div>

          <div className="mt-10 flex items-center justify-between">
            <button
              onClick={prev}
              disabled={step === 0}
              className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm text-muted-foreground transition hover:text-foreground disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" /> Previous
            </button>
            <button
              onClick={next}
              disabled={!hasAnswer}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
            >
              {step === total - 1 ? "Complete" : "Continue"} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
