import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Sparkles, MessageCircle, BookOpen, Flame, Compass } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/journey")({
  component: JourneyPage,
  head: () => ({
    meta: [
      { title: "Your Journey — Soul Direction" },
      { name: "description", content: "A timeline of your readings, reflections, and conversations with the Soul Coach." },
    ],
  }),
});

interface Reading { id: string; title: string | null; content: string; created_at: string }
interface CoachMsg { id: string; reading_id: string; role: string; content: string; created_at: string }
interface Checkin { id: string; prompt: string; reading_id: string | null; created_at: string }

type TimelineItem =
  | { kind: "reading"; at: string; reading: Reading }
  | { kind: "coach"; at: string; readingId: string; readingTitle: string; count: number }
  | { kind: "checkin"; at: string; checkin: Checkin };

function computeStreak(dates: string[]): number {
  if (!dates.length) return 0;
  const set = new Set(dates.map((d) => new Date(d).toISOString().slice(0, 10)));
  let streak = 0;
  const day = new Date();
  // allow today OR yesterday to count as start
  const todayKey = day.toISOString().slice(0, 10);
  if (!set.has(todayKey)) day.setUTCDate(day.getUTCDate() - 1);
  while (set.has(day.toISOString().slice(0, 10))) {
    streak++;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  return streak;
}

function JourneyPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [messages, setMessages] = useState<CoachMsg[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) { navigate({ to: "/auth" }); return; }
      const [r, m, c] = await Promise.all([
        supabase.from("readings").select("id,title,content,created_at").order("created_at", { ascending: false }),
        supabase.from("coach_messages").select("id,reading_id,role,content,created_at").order("created_at", { ascending: true }),
        supabase.from("daily_checkins").select("id,prompt,reading_id,created_at").order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      setReadings((r.data ?? []) as Reading[]);
      setMessages((m.data ?? []) as CoachMsg[]);
      setCheckins((c.data ?? []) as Checkin[]);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [navigate]);

  const items = useMemo<TimelineItem[]>(() => {
    const out: TimelineItem[] = [];
    for (const r of readings) out.push({ kind: "reading", at: r.created_at, reading: r });
    for (const c of checkins) out.push({ kind: "checkin", at: c.created_at, checkin: c });

    // group coach messages by reading; one timeline node per reading conversation, anchored at last message
    const byReading = new Map<string, CoachMsg[]>();
    for (const m of messages) {
      if (!byReading.has(m.reading_id)) byReading.set(m.reading_id, []);
      byReading.get(m.reading_id)!.push(m);
    }
    for (const [rid, msgs] of byReading) {
      const last = msgs[msgs.length - 1];
      const reading = readings.find((r) => r.id === rid);
      out.push({
        kind: "coach",
        at: last.created_at,
        readingId: rid,
        readingTitle: reading?.title ?? "Your Soul Direction",
        count: msgs.length,
      });
    }

    return out.sort((a, b) => +new Date(b.at) - +new Date(a.at));
  }, [readings, messages, checkins]);

  const grouped = useMemo(() => {
    const map = new Map<string, TimelineItem[]>();
    for (const it of items) {
      const key = new Date(it.at).toLocaleDateString(undefined, { year: "numeric", month: "long" });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(it);
    }
    return [...map.entries()];
  }, [items]);

  const stats = useMemo(() => {
    const days = new Set(
      [...readings.map((r) => r.created_at), ...checkins.map((c) => c.created_at), ...messages.map((m) => m.created_at)]
        .map((d) => new Date(d).toISOString().slice(0, 10))
    );
    const first = [...readings].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))[0];
    const walkingDays = first ? Math.max(1, Math.round((Date.now() - +new Date(first.created_at)) / 86400000)) : 0;
    return {
      readings: readings.length,
      messages: messages.length,
      activeDays: days.size,
      walkingDays,
      streak: computeStreak(checkins.map((c) => c.created_at)),
    };
  }, [readings, messages, checkins]);

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-3xl px-6 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Home
        </Link>

        <div className="mt-10 text-center">
          <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember glow">
            <Compass className="h-6 w-6 text-primary-foreground" />
          </div>
          <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">Your journey</p>
          <h1 className="mt-3 font-display text-4xl md:text-5xl">
            The path so <em className="text-gradient-aurora">far</em>
          </h1>
        </div>

        {loading ? (
          <p className="mt-12 text-center text-muted-foreground italic">Gathering your story…</p>
        ) : items.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-border bg-card/40 p-10 text-center backdrop-blur-md">
            <p className="text-muted-foreground">
              Your journey hasn't begun yet. Take the quiz to receive your first reading.
            </p>
            <Link to="/quiz" className="mt-6 inline-flex items-center gap-2 rounded-full bg-ember px-6 py-3 text-sm font-medium text-primary-foreground glow">
              Begin <Sparkles className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Readings" value={stats.readings} />
              <Stat label="Coach messages" value={stats.messages} />
              <Stat label="Active days" value={stats.activeDays} />
              <Stat
                label="Streak"
                value={stats.streak}
                icon={stats.streak > 0 ? <Flame className="h-4 w-4 text-ember" /> : null}
              />
            </div>
            {stats.walkingDays > 0 && (
              <p className="mt-4 text-center text-sm text-muted-foreground italic">
                You've been walking this path for {stats.walkingDays} day{stats.walkingDays === 1 ? "" : "s"}.
              </p>
            )}

            <div className="relative mt-12">
              <div className="absolute left-3 top-2 bottom-2 w-px bg-gradient-to-b from-gold/60 via-gold/20 to-transparent" />

              <div className="space-y-10">
                {grouped.map(([month, group]) => (
                  <section key={month}>
                    <h2 className="ml-10 mb-4 text-xs uppercase tracking-[0.3em] text-muted-foreground">
                      {month}
                    </h2>
                    <div className="space-y-4">
                      {group.map((it) => (
                        <TimelineNode key={nodeKey(it)} item={it} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function nodeKey(it: TimelineItem): string {
  if (it.kind === "reading") return "r-" + it.reading.id;
  if (it.kind === "coach") return "c-" + it.readingId + "-" + it.at;
  return "k-" + it.checkin.id;
}

function Stat({ label, value, icon }: { label: string; value: number; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card/40 p-4 text-center backdrop-blur-md">
      <div className="flex items-center justify-center gap-1 font-display text-2xl text-foreground">
        {icon}
        {value}
      </div>
      <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
    </div>
  );
}

function TimelineNode({ item }: { item: TimelineItem }) {
  const date = new Date(item.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });

  if (item.kind === "reading") {
    const excerpt = item.reading.content.replace(/[#*_>`]/g, "").trim().slice(0, 160);
    return (
      <NodeShell icon={<BookOpen className="h-3.5 w-3.5" />} date={date}>
        <p className="text-xs uppercase tracking-[0.2em] text-gold/80">Reading</p>
        <h3 className="mt-1 font-display text-xl">{item.reading.title ?? "Your Soul Direction"}</h3>
        <p className="mt-2 line-clamp-2 text-sm text-foreground/75">{excerpt}…</p>
        <Link
          to="/reading/$id"
          params={{ id: item.reading.id }}
          className="mt-3 inline-block text-sm text-gold hover:underline"
        >
          Open →
        </Link>
      </NodeShell>
    );
  }

  if (item.kind === "coach") {
    return (
      <NodeShell icon={<MessageCircle className="h-3.5 w-3.5" />} date={date}>
        <p className="text-xs uppercase tracking-[0.2em] text-gold/80">Soul Coach</p>
        <p className="mt-1 text-sm text-foreground/85">
          You spoke with your Soul Coach about <em className="text-gold">{item.readingTitle}</em> —{" "}
          {item.count} message{item.count === 1 ? "" : "s"}.
        </p>
        <Link
          to="/reading/$id"
          params={{ id: item.readingId }}
          className="mt-3 inline-block text-sm text-gold hover:underline"
        >
          Continue →
        </Link>
      </NodeShell>
    );
  }

  return (
    <NodeShell icon={<Sparkles className="h-3.5 w-3.5" />} date={date}>
      <p className="text-xs uppercase tracking-[0.2em] text-gold/80">Daily check-in</p>
      <p className="mt-1 text-sm italic text-foreground/85">"{item.checkin.prompt}"</p>
    </NodeShell>
  );
}

function NodeShell({ icon, date, children }: { icon: React.ReactNode; date: string; children: React.ReactNode }) {
  return (
    <div className="relative pl-10">
      <span className="absolute left-0 top-3 inline-flex h-6 w-6 items-center justify-center rounded-full border border-gold/40 bg-background text-gold">
        {icon}
      </span>
      <div className="rounded-2xl border border-border bg-card/40 p-5 backdrop-blur-md">
        <p className="float-right text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{date}</p>
        {children}
      </div>
    </div>
  );
}
