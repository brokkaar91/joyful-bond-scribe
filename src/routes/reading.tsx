import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Sparkles, RotateCw, BookmarkPlus, Check, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { savePendingReading, consumePendingReading } from "@/lib/pendingReading";
import { exportReadingPdf } from "@/lib/exportReadingPdf";


export const Route = createFileRoute("/reading")({
  component: Reading,
  head: () => ({
    meta: [
      { title: "Your Soul Direction Reading" },
      { name: "description", content: "A personalized AI-crafted reading of your soul's direction." },
    ],
  }),
});

function renderMarkdown(md: string) {
  // Tiny, dependency-free markdown for headings, bold, italics, lists.
  const lines = md.split("\n");
  const out: React.ReactElement[] = [];
  let list: string[] = [];
  const flushList = () => {
    if (list.length) {
      out.push(
        <ul key={`ul-${out.length}`} className="my-4 space-y-2 pl-5 list-disc marker:text-gold/70">
          {list.map((li, i) => (
            <li key={i} className="text-foreground/90" dangerouslySetInnerHTML={{ __html: inline(li) }} />
          ))}
        </ul>,
      );
      list = [];
    }
  };
  const inline = (s: string) =>
    s
      .replace(/\*\*(.+?)\*\*/g, '<strong class="text-foreground">$1</strong>')
      .replace(/\*(.+?)\*/g, '<em class="text-gold">$1</em>');

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flushList(); continue; }
    if (line.startsWith("# ")) {
      flushList();
      out.push(
        <h1 key={out.length} className="font-display text-4xl md:text-5xl mt-2 mb-4 text-gradient-aurora">
          {line.slice(2)}
        </h1>,
      );
    } else if (line.startsWith("## ")) {
      flushList();
      out.push(
        <h2 key={out.length} className="font-display text-2xl md:text-3xl mt-8 mb-3 text-foreground">
          {line.slice(3)}
        </h2>,
      );
    } else if (/^[-*]\s+/.test(line)) {
      list.push(line.replace(/^[-*]\s+/, ""));
    } else {
      flushList();
      out.push(
        <p key={out.length} className="my-3 leading-relaxed text-foreground/90"
           dangerouslySetInnerHTML={{ __html: inline(line) }} />,
      );
    }
  }
  flushList();
  return out;
}

function Reading() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"loading" | "streaming" | "done" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isAuthed, setIsAuthed] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setIsAuthed(!!data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setIsAuthed(!!session));
    return () => sub.subscription.unsubscribe();
  }, []);

  async function handleSave() {
    setSaveState("saving");
    setSaveError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        savePendingReading({ content: text });
        navigate({ to: "/auth" });
        return;
      }
      const raw = sessionStorage.getItem("soulDirection");
      const payload = raw ? JSON.parse(raw) : { answers: {}, questions: [] };
      const title = (text.split("\n").find((l) => l.startsWith("# "))?.slice(2) ?? "Your Soul Direction").trim();
      const { data, error } = await supabase
        .from("readings")
        .insert({
          user_id: sessionData.session.user.id,
          title,
          content: text,
          answers: payload.answers,
          questions: payload.questions,
        })
        .select("id")
        .single();
      if (error) throw error;
      setSaveState("saved");
      if (data?.id) navigate({ to: "/reading/$id", params: { id: data.id } });
    } catch (e) {
      setSaveState("error");
      setSaveError(e instanceof Error ? e.message : "Could not save.");
    }
  }

  // Defensive: if user arrives here already authed with a pendingReading, consume it.
  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const id = await consumePendingReading(data.session.user.id);
      if (id) navigate({ to: "/reading/$id", params: { id } });
    })();
  }, [navigate]);


  async function generate() {
    setText("");
    setError(null);
    setSaveState("idle");
    setSaveError(null);
    setStatus("loading");


    let payload: { answers: unknown; questions: unknown } | null = null;
    try {
      const raw = sessionStorage.getItem("soulDirection");
      if (raw) payload = JSON.parse(raw);
    } catch { /* ignore */ }

    if (!payload) {
      setStatus("error");
      setError("We couldn't find your quiz answers. Please take the quiz first.");
      return;
    }

    try {
      const res = await fetch("/api/reading", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok || !res.body) {
        if (res.status === 429) throw new Error("The coach is overwhelmed right now. Please try again in a moment.");
        if (res.status === 402) throw new Error("AI credits are exhausted. Please add credits to continue.");
        throw new Error(`Reading failed (${res.status}).`);
      }
      setStatus("streaming");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        setText((t) => t + decoder.decode(value, { stream: true }));
      }
      setStatus("done");
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    generate();
  }, []);

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-2xl px-6 py-12">
        <div className="flex items-center justify-between">
          <Link to="/quiz" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to quiz
          </Link>
          <button
            onClick={generate}
            disabled={status === "loading" || status === "streaming"}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground disabled:opacity-40"
          >
            <RotateCw className="h-4 w-4" /> Regenerate
          </button>
        </div>

        <div className="mt-10 text-center">
          <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember glow">
            <Sparkles className="h-6 w-6 text-primary-foreground" />
          </div>
          <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">AI Soul Coach</p>
        </div>

        <article className="mt-10 rounded-3xl border border-border bg-card/40 p-8 md:p-10 backdrop-blur-md min-h-[40vh]">
          {status === "loading" && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-10 w-10 animate-glow rounded-full bg-ember/60" />
              <p className="mt-6 font-display text-xl text-muted-foreground italic">
                Listening to the threads of your soul…
              </p>
            </div>
          )}

          {status === "error" && (
            <div className="text-center py-10">
              <p className="text-destructive">{error}</p>
              <div className="mt-6 flex justify-center gap-3">
                <button
                  onClick={() => navigate({ to: "/quiz" })}
                  className="rounded-full border border-border px-5 py-2 text-sm hover:bg-card"
                >
                  Take the quiz
                </button>
                <button
                  onClick={generate}
                  className="rounded-full bg-ember px-5 py-2 text-sm text-primary-foreground glow"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          {(status === "streaming" || status === "done") && (
            <div className="prose-soul">
              {renderMarkdown(text)}
              {status === "streaming" && (
                <span className="ml-1 inline-block h-5 w-[2px] animate-pulse bg-gold align-middle" />
              )}
            </div>
          )}
        </article>

        {status === "done" && (
          <div className="mt-10 flex flex-col items-center gap-4">
            <button
              onClick={handleSave}
              disabled={saveState === "saving" || saveState === "saved"}
              className="inline-flex items-center gap-2 rounded-full bg-ember px-7 py-3 text-sm font-medium text-primary-foreground glow transition hover:scale-[1.02] disabled:opacity-60 disabled:hover:scale-100"
            >
              {saveState === "saved" ? (
                <><Check className="h-4 w-4" /> Saved to your profile</>
              ) : saveState === "saving" ? (
                "Saving…"
              ) : (
                <><BookmarkPlus className="h-4 w-4" /> {isAuthed ? "Save to my profile" : "Sign in to save"}</>
              )}
            </button>
            <button
              onClick={() => exportReadingPdf(text)}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <Download className="h-4 w-4" /> Download as PDF
            </button>
            {saveError && <p className="text-sm text-destructive">{saveError}</p>}
            {saveState === "saved" && (
              <Link to="/profile" className="text-sm text-gold hover:underline">
                View your readings →
              </Link>
            )}
            <Link to="/quiz" className="text-sm text-muted-foreground hover:text-foreground">
              Begin a new reflection
            </Link>
          </div>
        )}

      </div>
    </main>
  );
}
