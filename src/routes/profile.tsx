import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Sparkles, Trash2, LogOut, Flame, Check, Sun } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { extractNextSteps } from "@/lib/exportReadingPdf";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
  head: () => ({
    meta: [
      { title: "Your Readings — Soul Direction" },
      { name: "description", content: "Your saved soul direction readings." },
    ],
  }),
});

interface Reading {
  id: string;
  title: string | null;
  content: string;
  created_at: string;
}

interface Checkin {
  id: string;
  prompt: string;
  reading_id: string | null;
  created_at: string;
}

function dayOfYear(d = new Date()) {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((+d - +start) / 86400000);
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function computeStreak(dates: string[]): number {
  if (!dates.length) return 0;
  const set = new Set(dates.map((d) => new Date(d).toISOString().slice(0, 10)));
  let streak = 0;
  const day = new Date();
  if (!set.has(day.toISOString().slice(0, 10))) day.setUTCDate(day.getUTCDate() - 1);
  while (set.has(day.toISOString().slice(0, 10))) {
    streak++;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  return streak;
}

function ProfilePage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [displayName, setDisplayName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [userId, setUserId] = useState<string>("");
  const [savingCheckin, setSavingCheckin] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        navigate({ to: "/auth" });
        return;
      }
      setEmail(sessionData.session.user.email ?? "");
      setUserId(sessionData.session.user.id);

      const [{ data: profile }, { data: list }, { data: ck }] = await Promise.all([
        supabase.from("profiles").select("display_name").eq("id", sessionData.session.user.id).maybeSingle(),
        supabase.from("readings").select("id,title,content,created_at").order("created_at", { ascending: false }),
        supabase.from("daily_checkins").select("id,prompt,reading_id,created_at").order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      setDisplayName(profile?.display_name ?? "");
      setReadings((list ?? []) as Reading[]);
      setCheckins((ck ?? []) as Checkin[]);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [navigate]);

  const latest = readings[0];
  const nextSteps = useMemo(() => (latest ? extractNextSteps(latest.content) : []), [latest]);
  const todaysPrompt = useMemo(() => {
    if (!nextSteps.length) return null;
    return nextSteps[dayOfYear() % nextSteps.length];
  }, [nextSteps]);
  const sittingToday = useMemo(
    () => checkins.some((c) => new Date(c.created_at).toISOString().slice(0, 10) === todayKey()),
    [checkins]
  );
  const streak = useMemo(() => computeStreak(checkins.map((c) => c.created_at)), [checkins]);

  async function handleCheckin() {
    if (!todaysPrompt || sittingToday || savingCheckin) return;
    setSavingCheckin(true);
    const { data, error } = await supabase
      .from("daily_checkins")
      .insert({ user_id: userId, reading_id: latest?.id ?? null, prompt: todaysPrompt })
      .select("id,prompt,reading_id,created_at")
      .single();
    if (!error && data) setCheckins((c) => [data as Checkin, ...c]);
    setSavingCheckin(false);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this reading? This cannot be undone.")) return;
    const { error } = await supabase.from("readings").delete().eq("id", id);
    if (!error) setReadings((r) => r.filter((x) => x.id !== id));
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-3xl px-6 py-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
          <div className="flex items-center gap-4">
            <Link to="/journey" className="text-sm text-muted-foreground hover:text-foreground">
              Journey
            </Link>
            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>

        <div className="mt-10 text-center">
          <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember glow">
            <Sparkles className="h-6 w-6 text-primary-foreground" />
          </div>
          <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">Your sanctuary</p>
          <h1 className="mt-3 font-display text-4xl md:text-5xl">
            {displayName ? `Hello, ${displayName}` : "Welcome"}
          </h1>
          <p className="mt-3 text-muted-foreground">{email}</p>
          {streak > 0 && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-sm text-ember">
              <Flame className="h-4 w-4" /> {streak}-day streak
            </p>
          )}
        </div>

        {todaysPrompt && (
          <section className="mt-10 rounded-3xl border border-gold/30 bg-card/60 p-6 md:p-8 backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-gold/80">
              <Sun className="h-3.5 w-3.5" /> Today
            </div>
            <p className="mt-3 font-display text-2xl leading-snug">{todaysPrompt}</p>
            <button
              onClick={handleCheckin}
              disabled={sittingToday || savingCheckin}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-ember px-5 py-2.5 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
            >
              {sittingToday ? (
                <><Check className="h-4 w-4" /> Sat with this today</>
              ) : savingCheckin ? (
                "Marking…"
              ) : (
                "I sat with this today"
              )}
            </button>
          </section>
        )}

        <div className="mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">Saved readings</h2>
            <Link
              to="/quiz"
              className="rounded-full bg-ember px-4 py-2 text-xs font-medium text-primary-foreground glow"
            >
              New reading
            </Link>
          </div>

          {loading ? (
            <p className="text-muted-foreground italic">Loading your readings…</p>
          ) : readings.length === 0 ? (
            <div className="rounded-3xl border border-border bg-card/40 p-10 text-center backdrop-blur-md">
              <p className="text-muted-foreground">
                You haven't saved any readings yet. Take the quiz to receive your first.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {readings.map((r) => (
                <article
                  key={r.id}
                  className="rounded-3xl border border-border bg-card/40 p-6 backdrop-blur-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                        {new Date(r.created_at).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </p>
                      <h3 className="mt-1 font-display text-xl">{r.title ?? "Your Soul Direction"}</h3>
                    </div>
                    <button
                      onClick={() => handleDelete(r.id)}
                      className="rounded-full border border-border p-2 text-muted-foreground transition hover:text-destructive"
                      aria-label="Delete reading"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-4 line-clamp-4 whitespace-pre-line text-sm text-foreground/80">
                    {r.content.replace(/[#*_>`]/g, "").trim()}
                  </p>
                  <Link
                    to="/reading/$id"
                    params={{ id: r.id }}
                    className="mt-4 inline-block text-sm text-gold hover:underline"
                  >
                    Read again →
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
