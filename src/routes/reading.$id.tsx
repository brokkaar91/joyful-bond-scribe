import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Sparkles, Send, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { exportReadingPdf } from "@/lib/exportReadingPdf";
import { SoulInfographic } from "@/components/SoulInfographic";
import { CareerDirections } from "@/components/CareerDirections";
import { CareerFitBreakdown } from "@/components/CareerFitBreakdown";
import type { SoulProfile } from "@/lib/soulProfile";


export const Route = createFileRoute("/reading/$id")({
  component: SavedReading,
  head: () => ({
    meta: [{ title: "Your Saved Reading — Soul Direction" }],
  }),
});

function renderMarkdown(md: string) {
  const lines = md.split("\n");
  const out: React.ReactElement[] = [];
  let list: string[] = [];
  const inline = (s: string) =>
    s
      .replace(/\*\*(.+?)\*\*/g, '<strong class="text-foreground">$1</strong>')
      .replace(/\*(.+?)\*/g, '<em class="text-gold">$1</em>');
  const flush = () => {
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
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flush(); continue; }
    if (line.startsWith("# ")) {
      flush();
      out.push(<h1 key={out.length} className="font-display text-4xl md:text-5xl mt-2 mb-4 text-gradient-aurora">{line.slice(2)}</h1>);
    } else if (line.startsWith("## ")) {
      flush();
      out.push(<h2 key={out.length} className="font-display text-2xl md:text-3xl mt-8 mb-3">{line.slice(3)}</h2>);
    } else if (/^[-*]\s+/.test(line)) {
      list.push(line.replace(/^[-*]\s+/, ""));
    } else {
      flush();
      out.push(<p key={out.length} className="my-3 leading-relaxed text-foreground/90" dangerouslySetInnerHTML={{ __html: inline(line) }} />);
    }
  }
  flush();
  return out;
}

interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

function SavedReading() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [content, setContent] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<string>("");
  const [profile, setProfile] = useState<SoulProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="absolute inset-0 starfield opacity-50 pointer-events-none" />
      <div className="relative z-10 mx-auto max-w-3xl px-6 py-12">

        <div className="flex items-center justify-between">
          <Link to="/profile" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to your readings
          </Link>
          {content && (
            <button
              onClick={() => exportReadingPdf(content, createdAt, profile)}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <Download className="h-4 w-4" /> PDF
            </button>
          )}
        </div>

        <div className="mt-10 text-center">
          <div className="mx-auto mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember glow">
            <Sparkles className="h-6 w-6 text-primary-foreground" />
          </div>
          {createdAt && (
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
              {new Date(createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}
            </p>
          )}
        </div>

        {profile && <SoulInfographic profile={profile} />}

        <ReadingBody
          id={id}
          content={content}
          error={error}
          onLoad={(c, t, p) => { setContent(c); setCreatedAt(t); setProfile(p); }}
          onError={(e) => setError(e)}
          onAuthMissing={() => navigate({ to: "/auth" })}
        />

        {profile && <CareerDirections profile={profile} />}
        {profile && <CareerFitBreakdown profile={profile} />}

        {content && <CoachChat readingId={id} />}

      </div>
    </main>
  );
}

function ReadingBody({
  id,
  content,
  error,
  onLoad,
  onError,
  onAuthMissing,
}: {
  id: string;
  content: string | null;
  error: string | null;
  onLoad: (content: string, createdAt: string, profile: SoulProfile | null) => void;
  onError: (e: string) => void;
  onAuthMissing: () => void;
}) {
  useEffect(() => {
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        onAuthMissing();
        return;
      }
      const { data, error } = await supabase
        .from("readings")
        .select("content,created_at,profile")
        .eq("id", id)
        .maybeSingle();
      if (error || !data) {
        onError("We couldn't find that reading.");
        return;
      }
      onLoad(data.content, data.created_at, (data.profile as unknown as SoulProfile) ?? null);
    })();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <article className="mt-10 rounded-3xl border border-border bg-card/40 p-8 md:p-10 backdrop-blur-md">
      {error && <p className="text-destructive text-center">{error}</p>}
      {!error && !content && <p className="text-muted-foreground italic text-center">Loading…</p>}
      {content && <div className="prose-soul">{renderMarkdown(content)}</div>}
    </article>
  );
}

function CoachChat({ readingId }: { readingId: string }) {
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [input, setInput] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [status, setStatus] = useState<"idle" | "submitted" | "streaming" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load history
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("coach_messages")
        .select("id,role,content")
        .eq("reading_id", readingId)
        .order("created_at", { ascending: true });
      setMessages((data ?? []) as CoachMessage[]);
      setLoadingHistory(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    })();
  }, [readingId]);

  // Auto-scroll on new messages / stream chunks
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, streamingText]);

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const msg = input.trim();
    if (!msg || status === "submitted" || status === "streaming") return;

    setError(null);
    setStatus("submitted");
    const optimistic: CoachMessage = { id: `tmp-${Date.now()}`, role: "user", content: msg };
    setMessages((m) => [...m, optimistic]);
    setInput("");

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("You need to be signed in.");

      const res = await fetch("/api/coach", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ readingId, message: msg }),
      });
      if (!res.ok || !res.body) {
        if (res.status === 429) throw new Error("The coach is overwhelmed right now. Please try again in a moment.");
        if (res.status === 402) throw new Error("AI credits are exhausted. Please add credits to continue.");
        throw new Error(`Coach failed (${res.status}).`);
      }

      setStatus("streaming");
      setStreamingText("");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        acc += chunk;
        setStreamingText(acc);
      }
      setMessages((m) => [...m, { id: `a-${Date.now()}`, role: "assistant", content: acc }]);
      setStreamingText("");
      setStatus("idle");
      setTimeout(() => inputRef.current?.focus(), 50);
    } catch (e) {
      setStatus("error");
      setError(e instanceof Error ? e.message : "Something went wrong.");
      // remove the optimistic user msg so they can retry without dupes
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      setInput(msg);
    }
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  if (loadingHistory) {
    return (
      <div className="mt-10 text-center text-sm text-muted-foreground italic">
        Calling the coach…
      </div>
    );
  }

  return (
    <section className="mt-12">
      <div className="mb-5 text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Continue with your</p>
        <h2 className="mt-2 font-display text-3xl">Soul Coach</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Ask anything about your reading — go deeper, question, reflect.
        </p>
      </div>

      <div className="rounded-3xl border border-border bg-card/40 backdrop-blur-md">
        <div className="max-h-[60vh] overflow-y-auto p-6 md:p-8 space-y-6">
          {messages.length === 0 && status === "idle" && (
            <p className="text-center text-sm text-muted-foreground italic">
              Try: "What does this invitation really mean for me right now?"
            </p>
          )}

          {messages.map((m) => (
            <MessageBubble key={m.id} role={m.role} content={m.content} />
          ))}

          {status === "submitted" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground italic">
              <span className="h-2 w-2 rounded-full bg-gold animate-glow" />
              The coach is listening…
            </div>
          )}

          {status === "streaming" && streamingText && (
            <MessageBubble role="assistant" content={streamingText} streaming />
          )}

          {error && (
            <p className="text-sm text-destructive text-center">{error}</p>
          )}
          <div ref={scrollRef} />
        </div>

        <form
          onSubmit={handleSend}
          className="border-t border-border p-4 md:p-5 flex items-end gap-3"
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKey}
            rows={1}
            placeholder="Ask the coach…"
            disabled={status === "submitted" || status === "streaming"}
            className="flex-1 resize-none rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm focus:border-gold/50 focus:outline-none disabled:opacity-60 max-h-40"
          />
          <button
            type="submit"
            disabled={!input.trim() || status === "submitted" || status === "streaming"}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ember text-primary-foreground glow transition hover:scale-[1.03] disabled:opacity-40 disabled:hover:scale-100"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}

function MessageBubble({
  role,
  content,
  streaming = false,
}: {
  role: "user" | "assistant";
  content: string;
  streaming?: boolean;
}) {
  if (role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-sm text-primary-foreground whitespace-pre-wrap">
          {content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3">
      <div className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ember/20 text-gold">
        <Sparkles className="h-3.5 w-3.5" />
      </div>
      <div className="flex-1 text-sm text-foreground/90">
        <div className="prose-soul">{renderMarkdown(content)}</div>
        {streaming && (
          <span className="ml-1 inline-block h-4 w-[2px] animate-pulse bg-gold align-middle" />
        )}
      </div>
    </div>
  );
}
